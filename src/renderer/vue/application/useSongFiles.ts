import type { Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ChoosePathsPurpose } from '../../../contract/channels';
import type { FileLinkView, SongDetailView, StageView } from '../../../contract/views';
import { everySongFile, newestMix } from '../domain/songs/files';
import { useApi } from './useApi';
import { useLinkFiles, useLinkPaths } from './useLinkFiles';
import { useLocate } from './useLocate';
import { usePlayer } from './usePlayer';
import { useToast } from './useToast';

export function useSongFiles(song: Ref<SongDetailView | null>, stageTitle: (stage: StageView) => string) {
    const api = useApi();
    const toast = useToast();
    const locateDialog = useLocate();
    const player = usePlayer();
    const linkFiles = useLinkFiles();
    const linkPaths = useLinkPaths();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function linkToStage(stage: StageView, paths?: string[]): Promise<void> {
        const target = { type: 'stage' as const, id: stage.id };
        if (paths === undefined) {
            await linkFiles(target, stageTitle(stage));
        } else {
            await linkPaths(target, stageTitle(stage), paths);
        }
    }

    async function linkMasters(paths?: string[]): Promise<void> {
        const current = song.value;
        if (current === null) {
            return;
        }
        const target = { type: 'song' as const, id: current.id };
        if (paths === undefined) {
            await linkFiles(target, current.title, 'master');
        } else {
            await linkPaths(target, current.title, paths, 'master');
        }
    }

    async function linkToSong(paths?: string[], purpose: ChoosePathsPurpose = 'link-files'): Promise<void> {
        const current = song.value;
        if (current === null) {
            return;
        }
        const target = { type: 'song' as const, id: current.id };
        if (paths === undefined) {
            await linkFiles(target, current.title, null, purpose);
        } else {
            await linkPaths(target, current.title, paths);
        }
    }

    async function chooseFinal(master: FileLinkView): Promise<void> {
        const current = song.value;
        if (current === null) {
            return;
        }
        try {
            await api.change('choose-final-master', { songId: current.id, linkId: master.id });
            toast.success(t('files.finalSet', { n: master.version ?? 0 }));
        } catch (error) {
            fail(error);
        }
    }

    const visibleFiles = (): FileLinkView[] => (song.value === null ? [] : everySongFile(song.value).map((entry) => entry.file));

    function locate(file: FileLinkView): void {
        locateDialog.open(file, visibleFiles());
    }

    const loadedOf = (file: FileLinkView) => ({ link: file, title: song.value?.title ?? file.name, songId: song.value?.id ?? null });

    async function openInstead(file: FileLinkView): Promise<void> {
        try {
            await api.act('open-linked-file', { linkId: file.id });
            if (file.kind === 'master') {
                toast.info(t('files.aiffOpened', { n: file.version ?? 0 }));
            }
        } catch (error) {
            fail(error);
        }
    }

    async function play(file: FileLinkView): Promise<void> {
        if (file.missing) {
            locate(file);
            return;
        }
        if (!file.playable) {
            await openInstead(file);
            return;
        }
        await player.toggle(loadedOf(file));
    }

    async function playAsB(file: FileLinkView): Promise<void> {
        if (!file.missing && file.playable) {
            await player.playAsB(loadedOf(file));
        }
    }

    async function compare(master: FileLinkView): Promise<void> {
        const current = song.value;
        if (current === null) {
            return;
        }
        const mix = newestMix(current);
        if (mix === null) {
            toast.info(t('player.noMix'));
            return;
        }
        await player.compare(loadedOf(mix), loadedOf(master));
    }

    async function attach(file: FileLinkView, stage: StageView | null): Promise<boolean> {
        const current = song.value;
        if (current === null || file.missing) {
            return false;
        }
        const target = stage === null ? { type: 'song' as const, id: current.id } : { type: 'stage' as const, id: stage.id };
        const name = file.label ?? file.name;
        try {
            await api.change('attach-file-link', { linkId: file.id, target });
            toast.success(t('files.attach.done', { name, target: stage === null ? current.title : stageTitle(stage) }));
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    return { linkToStage, linkMasters, linkToSong, chooseFinal, locate, play, playAsB, compare, attach };
}
