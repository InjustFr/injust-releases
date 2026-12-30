import { computed, reactive, ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { DayString, LibraryView, ReleaseDetailView, ReleaseSummaryView, TrackView } from '../../../contract/views';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useDayFormat } from './useDayFormat';
import { useChoosePaths, useLinkFiles, useLinkPaths } from './useLinkFiles';
import { useSubmit, type Capture } from './useSubmit';
import { useToast } from './useToast';
import { isCoverKind } from '../domain/files/kinds';

const noticed = reactive(new Set<string>());

export function useReleaseTracks(release: Ref<ReleaseDetailView | null>) {
    const api = useApi();
    const router = useRouter();
    const toast = useToast();
    const confirm = useConfirm();
    const format = useDayFormat();
    const choose = useChoosePaths();
    const linkPaths = useLinkPaths();
    const linkFiles = useLinkFiles();
    const { t } = useI18n();
    const { fail, submit } = useSubmit();

    function noticeTracklist(): void {
        const current = release.value;
        if (current?.deliveredToDistributor === true) {
            noticed.add(current.id);
        }
    }

    async function linkToRelease(paths?: string[]): Promise<void> {
        const current = release.value;
        if (current === null) {
            return;
        }
        if (paths === undefined) {
            await linkFiles({ type: 'release', id: current.id }, current.title);
        } else {
            await linkPaths({ type: 'release', id: current.id }, current.title, paths);
        }
    }

    async function linkArtwork(paths?: string[]): Promise<void> {
        const current = release.value;
        if (current === null) {
            return;
        }
        const chosen = paths ?? (await choose());
        if (chosen.length === 0) {
            return;
        }
        const result = await linkPaths({ type: 'release', id: current.id }, current.title, chosen);
        const image = result?.linked.find((link) => link.previewable && isCoverKind(link.kind));
        if (image === undefined) {
            return;
        }
        try {
            await api.change('choose-cover', { releaseId: current.id, linkId: image.id });
            toast.success(t('release.artwork.set'));
        } catch (error) {
            fail(error);
        }
    }

    async function reorderTracks(songIds: string[]): Promise<boolean> {
        const current = release.value;
        if (current === null) {
            return false;
        }
        noticeTracklist();
        try {
            await api.change('reorder-tracks', { releaseId: current.id, songIds });
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    function openSingle(track: TrackView): void {
        if (track.single !== null) {
            void router.push(`/releases/${track.single.id}`);
        }
    }

    async function removeTrack(track: TrackView): Promise<void> {
        const current = release.value;
        if (current === null) {
            return;
        }
        const single = track.single;
        if (single !== null) {
            toast.error(t('errors.track.is_a_single', { song: track.song.title, single: single.title }), {
                label: t('release.track.openSingle'),
                run: () => {
                    openSingle(track);
                },
            });
            return;
        }
        noticeTracklist();
        const position = track.position;
        try {
            await api.change('remove-track', { releaseId: current.id, songId: track.song.id });
            toast.success(t('release.track.removed', { song: track.song.title, release: current.title }), {
                label: t('common.undo'),
                run: async () => {
                    try {
                        await api.change('add-track', { releaseId: current.id, songId: track.song.id, position });
                    } catch (error) {
                        fail(error);
                    }
                },
            });
        } catch (error) {
            fail(error);
        }
    }

    async function addTrack(songId: string, title: string): Promise<boolean> {
        const current = release.value;
        if (current === null) {
            return false;
        }
        noticeTracklist();
        try {
            await api.change('add-track', { releaseId: current.id, songId });
            toast.success(t('release.combobox.added', { song: title, release: current.title }));
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function addNewSong(title: string): Promise<boolean> {
        const current = release.value;
        if (current === null) {
            return false;
        }
        noticeTracklist();
        try {
            await api.change('add-new-song-to-release', { releaseId: current.id, title });
            toast.success(t('release.combobox.added', { song: title, release: current.title }));
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function detach(): Promise<void> {
        const current = release.value;
        const parent = current?.parent ?? null;
        if (current === null || parent === null) {
            return;
        }
        const confirmed = await confirm.ask({
            title: t('confirm.detach.title', { single: current.title, parent: parent.title }),
            body: t('confirm.detach.body', { parentType: t(`releases.noun.${parent.type}`) }),
            action: t('confirm.detach.action'),
            danger: false,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('detach-single', { id: current.id });
            toast.success(t('release.detached', { single: current.title }));
        } catch (error) {
            fail(error);
        }
    }

    async function parents(): Promise<ReleaseSummaryView[]> {
        try {
            const list = await api.get('list-releases', {});
            return list.releases.filter((candidate) => candidate.type !== 'single' && candidate.id !== release.value?.parent?.id);
        } catch {
            return [];
        }
    }

    async function attachSingle(parent: ReleaseSummaryView, capture: Capture): Promise<boolean> {
        const current = release.value;
        if (current === null) {
            return false;
        }
        return submit(capture, async () => {
            await api.change('attach-single', { id: current.id, parentId: parent.id });
            toast.success(t('release.attachDialog.done', { single: current.title, parent: parent.title }));
        });
    }

    async function promote(track: TrackView, releaseOn: DayString | null, capture: Capture): Promise<boolean> {
        const current = release.value;
        if (current === null) {
            return false;
        }
        return submit(capture, async () => {
            const created = await api.change('promote-track-to-single', { releaseId: current.id, songId: track.song.id, releaseOn });
            const message =
                releaseOn === null
                    ? t('release.promote.doneNoDate', { song: track.song.title })
                    : t('release.promote.done', { song: track.song.title, dayYear: format.value.dayYear(releaseOn) });
            toast.success(message, { label: t('release.promote.open'), run: () => void router.push(`/releases/${created.id}`) });
        });
    }

    function shownLibrary(): Ref<LibraryView | null> {
        const library = ref<LibraryView | null>(null);
        void api.load('show-library', {}, library).catch(() => undefined);
        return library;
    }

    return {
        p13Shown: computed(() => release.value !== null && release.value.deliveredToDistributor && noticed.has(release.value.id)),
        noticeTracklist,
        linkToRelease,
        linkArtwork,
        reorderTracks,
        removeTrack,
        addTrack,
        addNewSong,
        openSingle,
        detach,
        parents,
        attachSingle,
        promote,
        shownLibrary,
    };
}
