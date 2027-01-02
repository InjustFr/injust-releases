import { getCurrentScope, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { RequestOf } from '../../../contract/channels';
import type {
    LibraryView,
    ReleaseRefView,
    ReleaseSummaryView,
    SongCloseness,
    SongDetailView,
    SongRefView,
    SongSummaryView,
    SongsView,
    SongTake,
} from '../../../contract/views';
import type { RowMenuId } from '../../../contract/channels';
import type { MenuEntry } from '../domain/ui/menu';
import { SONG_CLOSENESSES, SONG_TAKES } from '../domain/songs/opinions';
import { songOn } from '../domain/songs/list';
import { ApiError } from '../domain/errors/ApiError';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useSongDialogs } from './useSongDialogs';
import { useToast } from './useToast';
import { useSubmit, type Capture } from './useSubmit';

export type Opinion = { field: 'take'; value: SongTake | null } | { field: 'closeness'; value: SongCloseness | null };

const TAKE_IDS: Record<SongTake, RowMenuId> = { like: 'take-like', unsure: 'take-unsure', dislike: 'take-dislike' };
const CLOSENESS_IDS: Record<SongCloseness, RowMenuId> = {
    rough: 'closeness-rough',
    getting_there: 'closeness-getting-there',
    nearly_there: 'closeness-nearly-there',
};

const detailsOf = (song: SongDetailView) => ({
    id: song.id,
    title: song.title,
    bpm: song.bpm,
    key: song.key,
    tuning: song.tuning,
    durationSeconds: song.durationSeconds,
    isrc: song.isrc,
    notes: song.notes,
});

export function useSongActions() {
    const api = useApi();
    const router = useRouter();
    const toast = useToast();
    const confirm = useConfirm();
    const dialogs = useSongDialogs();
    const { t } = useI18n();
    const { fail, submit } = useSubmit();
    const scope = getCurrentScope();

    async function shelve(song: SongRefView): Promise<void> {
        try {
            await api.change('shelve-song', { id: song.id });
            toast.success(t('song.shelvedToast', { title: song.title }), {
                label: t('common.undo'),
                run: () => unshelve(song, false),
            });
        } catch (error) {
            fail(error);
        }
    }

    async function unshelve(song: SongRefView, announce = true): Promise<void> {
        try {
            await api.change('unshelve-song', { id: song.id });
            if (announce) {
                toast.success(t('song.unshelvedToast', { title: song.title }));
            }
        } catch (error) {
            fail(error);
        }
    }

    async function change(songId: string, opinion: Opinion): Promise<void> {
        if (opinion.field === 'take') {
            await api.change('choose-song-take', { songId, take: opinion.value });
        } else {
            await api.change('choose-song-closeness', { songId, closeness: opinion.value });
        }
    }

    async function choose(song: SongRefView, previous: Opinion['value'], next: Opinion): Promise<void> {
        if (next.value === previous) {
            return;
        }
        try {
            await change(song.id, next);
            const message =
                next.value === null
                    ? t(`songs.${next.field}.cleared`, { title: song.title })
                    : t(`songs.${next.field}.chosen`, { title: song.title, value: t(`songs.${next.field}.${next.value}`) });
            toast.success(message, {
                label: t('common.undo'),
                run: async () => {
                    try {
                        await change(song.id, { ...next, value: previous } as Opinion);
                    } catch (error) {
                        fail(error);
                    }
                },
            });
        } catch (error) {
            fail(error);
        }
    }

    function opinionMenu(song: SongSummaryView): MenuEntry[] {
        const entries = (current: Opinion['value'], options: { id: RowMenuId; opinion: Opinion }[], clearId: RowMenuId): MenuEntry[] =>
            [...options, { id: clearId, opinion: { ...options[0]?.opinion, value: null } as Opinion }]
                .filter(({ opinion }) => opinion.value !== current)
                .map(({ id, opinion }) => ({
                    id,
                    label:
                        opinion.value === null
                            ? t(`songs.${opinion.field}.clear`)
                            : t('songs.menu.choice', {
                                  field: t(`songs.${opinion.field}.label`),
                                  value: t(`songs.${opinion.field}.${opinion.value}`),
                              }),
                    run: () => void choose(song, current, opinion),
                }));
        return [
            ...entries(
                song.take,
                SONG_TAKES.map((value) => ({ id: TAKE_IDS[value], opinion: { field: 'take', value } })),
                'take-clear',
            ),
            ...entries(
                song.closeness,
                SONG_CLOSENESSES.map((value) => ({ id: CLOSENESS_IDS[value], opinion: { field: 'closeness', value } })),
                'closeness-clear',
            ),
        ];
    }

    function singleMenu(song: SongRefView & { releases: readonly ReleaseRefView[] }): MenuEntry[] {
        if (songOn(song.releases).singles.length > 0) {
            return [];
        }
        return [
            {
                id: 'make-single',
                label: t('songs.menu.makeSingle'),
                run: () => {
                    dialogs.makeSingle(song);
                },
            },
        ];
    }

    async function remove(song: SongRefView, leave: boolean): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('confirm.deleteSong.title', { title: song.title }),
            body: t('confirm.deleteSong.body'),
            action: t('confirm.deleteSong.action'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            if (leave) {
                await router.replace('/songs');
            }
            await api.change('delete-song', { id: song.id });
            toast.success(t('song.actions.deleted', { title: song.title }));
        } catch (error) {
            fail(error);
        }
    }

    async function complete(song: SongRefView): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('confirm.completeStages.title', { title: song.title }),
            body: t('confirm.completeStages.body'),
            action: t('confirm.completeStages.action'),
            danger: false,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('complete-song-stages', { songId: song.id });
            toast.success(t('song.stagesCompleted', { title: song.title }));
        } catch (error) {
            fail(error);
        }
    }

    async function showFolder(linkId: string): Promise<void> {
        try {
            await api.act('reveal-linked-file', { linkId });
        } catch (error) {
            fail(error);
        }
    }

    function followSongs(into: Ref<SongsView | null>): void {
        void api.load('list-songs', {}, into).catch(() => undefined);
    }

    function followLibrary(into: Ref<LibraryView | null>): void {
        void api.load('show-library', {}, into).catch(() => undefined);
    }

    function followSong(id: string, into: Ref<SongDetailView | null>): void {
        const failed = (error: ApiError): void => {
            toast.error(error.message);
            if (error.isNotFound()) {
                void router.replace('/songs');
            }
        };
        scope?.run(() => void api.load('show-song', { id }, into, failed).catch(() => undefined));
    }

    async function folderOf(songId: string): Promise<string | null> {
        try {
            const detail = await api.get('show-song', { id: songId });
            return detail.files.find((file) => file.kind === 'folder' && !file.missing)?.id ?? null;
        } catch {
            return null;
        }
    }

    async function releases(): Promise<ReleaseSummaryView[]> {
        try {
            return (await api.get('list-releases', {})).releases;
        } catch {
            return [];
        }
    }

    async function addToRelease(releaseId: string, song: SongRefView, done: () => void): Promise<string | null> {
        try {
            const release = await api.change('add-track', { releaseId, songId: song.id });
            done();
            toast.success(t('songs.add.doneToRelease', { title: song.title, release: release.title }));
        } catch (error) {
            if (error instanceof ApiError && error.type !== 'shared.unexpected') {
                return error.message;
            }
            fail(error);
        }
        return null;
    }

    async function saveDetails(request: RequestOf<'edit-song'>, done: () => void, capture: Capture): Promise<void> {
        await submit(capture, async () => {
            const updated = await api.change('edit-song', request);
            done();
            toast.success(t('song.editor.saved', { title: updated.title }));
        });
    }

    async function saveDuration(song: SongDetailView, durationSeconds: number): Promise<void> {
        try {
            await api.change('edit-song', { ...detailsOf(song), durationSeconds });
        } catch (error) {
            fail(error);
        }
    }

    async function saveNotes(song: SongDetailView, notes: string | null): Promise<boolean> {
        try {
            await api.change('edit-song', { ...detailsOf(song), notes });
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    return {
        shelve,
        unshelve,
        choose,
        opinionMenu,
        singleMenu,
        remove,
        complete,
        showFolder,
        fail,
        followSongs,
        followLibrary,
        followSong,
        folderOf,
        releases,
        addToRelease,
        saveDetails,
        saveDuration,
        saveNotes,
    };
}
