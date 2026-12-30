import type { Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RequestOf } from '../../../contract/channels';
import type { DayString, ReleaseSheetView, SongDetailView, SongRefView, WorkStatus } from '../../../contract/views';
import type { Capture } from '../domain/errors/Capture';
import { metadataRequest } from '../domain/sheet/releaseInfo';
import { useApi } from './useApi';
import { useSheetDialogs, type GenresTarget } from './useSheetDialogs';
import { useSongDialogs, type SongField } from './useSongDialogs';
import { useToast } from './useToast';

const fileName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

export function useSheetActions() {
    const api = useApi();
    const toast = useToast();
    const dialogs = useSheetDialogs();
    const songDialogs = useSongDialogs();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function declare(song: SongRefView, on: DayString | null, before: DayString | null): Promise<void> {
        await api.change('record-sacem-declaration', { songId: song.id, on });
        toast.success(t(on === null ? 'sheet.toast.undeclared' : 'sheet.toast.declared', { song: song.title }), {
            label: t('common.undo'),
            run: () =>
                api
                    .change('record-sacem-declaration', { songId: song.id, on: before })
                    .then(() => undefined)
                    .catch(fail),
        });
    }

    async function saveText(releaseId: string): Promise<void> {
        try {
            const saved = await api.act('save-release-sheet', { releaseId });
            if (!saved.canceled) {
                toast.success(t('sheet.toast.saved', { file: fileName(saved.file) }));
            }
        } catch (error) {
            fail(error);
        }
    }

    async function tickStep(step: { stepId: string; title: string; previous: WorkStatus }): Promise<void> {
        try {
            await api.change('set-step-status', { stepId: step.stepId, status: 'done' });
            toast.success(t('sheet.works.stepTicked', { step: step.title }), {
                label: t('common.undo'),
                run: () =>
                    api
                        .change('set-step-status', { stepId: step.stepId, status: step.previous })
                        .then(() => undefined)
                        .catch(fail),
            });
        } catch (error) {
            fail(error);
        }
    }

    function undoWith(change: () => Promise<unknown>) {
        return {
            label: t('common.undo'),
            run: () =>
                change()
                    .then(() => undefined)
                    .catch(fail),
        };
    }

    function followSheet(releaseId: string, into: Ref<ReleaseSheetView | null>): void {
        void api
            .load('show-release-sheet', { releaseId }, into, (error) => {
                toast.error(error.message);
            })
            .catch(() => undefined);
    }

    async function openSongDetails(songId: string, field: SongField): Promise<void> {
        try {
            songDialogs.edit(await api.get('show-song', { id: songId }), field);
        } catch (error) {
            fail(error);
        }
    }

    async function openContributor(contributorId: string): Promise<void> {
        try {
            const view = await api.get('list-contributors', {});
            const person = view.contributors.find((candidate) => candidate.id === contributorId) ?? null;
            if (person !== null) {
                await dialogs.contributor(person);
            }
        } catch (error) {
            fail(error);
        }
    }

    async function saveGenres(target: GenresTarget, chosen: GenresTarget['genres'], done: () => void, capture: Capture): Promise<void> {
        const before = { ...target.genres };
        const send = (genres: GenresTarget['genres']) =>
            api.change('edit-release-genres', { releaseId: target.id, genre: genres.primary, subgenre: genres.secondary });
        try {
            await send(chosen);
            done();
            toast.success(
                t('sheet.toast.genres', { release: target.title }),
                undoWith(() => send(before)),
            );
        } catch (error) {
            if (!capture(error)) {
                fail(error);
            }
        }
    }

    async function readInfoSong(target: NonNullable<typeof dialogs.state.info>): Promise<SongDetailView | null> {
        try {
            const loaded = await api.get('show-song', { id: target.songId });
            return dialogs.state.info === target ? loaded : null;
        } catch (error) {
            dialogs.state.info = null;
            fail(error);
            return null;
        }
    }

    async function saveReleaseInfo(
        song: SongDetailView,
        request: RequestOf<'edit-song-metadata'>,
        done: () => void,
        capture: Capture,
    ): Promise<void> {
        const before = metadataRequest(song);
        try {
            await api.change('edit-song-metadata', request);
            done();
            toast.success(
                t('sheet.toast.info', { song: song.title }),
                undoWith(() => api.change('edit-song-metadata', before)),
            );
        } catch (error) {
            if (!capture(error)) {
                fail(error);
            }
        }
    }

    async function saveLyrics(songId: string, lyrics: string | null): Promise<boolean> {
        try {
            await api.change('edit-song-lyrics', { songId, lyrics });
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    return {
        declare,
        saveText,
        tickStep,
        fail,
        followSheet,
        openSongDetails,
        openContributor,
        saveGenres,
        readInfoSong,
        saveReleaseInfo,
        saveLyrics,
    };
}
