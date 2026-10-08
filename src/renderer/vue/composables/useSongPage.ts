import { computed, inject, provide, reactive, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ChoosePathsPurpose } from '../../../contract/channels';
import type { DayString, FileLinkView, SongDetailView, StageView, WorkStatus } from '../../../contract/views';
import { ApiError } from '../api/ApiError';
import { everySongFile, newestMix } from '../songs/files';
import { moved } from '../ui/reorder';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useLinkFiles, useLinkPaths } from './useLinkFiles';
import { useLocate } from './useLocate';
import { usePlayer } from './usePlayer';
import { useToast } from './useToast';

const STAGE_ERRORS = new Set(['stage.lyrics_before_melody', 'stage.lyrics_done_before_melody']);

export interface SongPage {
    song: Ref<SongDetailView | null>;
    today: ComputedRef<DayString>;
    editing: Ref<boolean>;
    renaming: Ref<string | null>;
    stageFilter: Ref<string | null>;
    stageErrors: Map<string, string>;
    stageTitle(stage: Pick<StageView, 'key' | 'title'>): string;
    setStageStatus(stage: StageView, status: WorkStatus): Promise<void>;
    renameStage(stage: StageView, title: string): Promise<boolean>;
    addStage(title: string): Promise<boolean>;
    removeStage(stage: StageView): Promise<void>;
    reorderStages(ids: string[]): Promise<boolean>;
    moveStage(index: number, delta: -1 | 1): Promise<boolean>;
    linkToStage(stage: StageView, paths?: string[]): Promise<void>;
    linkMasters(paths?: string[]): Promise<void>;
    linkToSong(paths?: string[], purpose?: ChoosePathsPurpose): Promise<void>;
    chooseFinal(master: FileLinkView): Promise<void>;
    locate(file: FileLinkView): void;
    play(file: FileLinkView): Promise<void>;
    playAsB(file: FileLinkView): Promise<void>;
    compare(master: FileLinkView): Promise<void>;
    attaching: Ref<FileLinkView | null>;
    attach(file: FileLinkView, stage: StageView | null): Promise<boolean>;
}

const KEY: InjectionKey<SongPage> = Symbol('song-page');

export function provideSongPage(song: Ref<SongDetailView | null>): SongPage {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const locateDialog = useLocate();
    const player = usePlayer();
    const linkFiles = useLinkFiles();
    const linkPaths = useLinkPaths();
    const { t } = useI18n();

    const editing = ref(false);
    const renaming = ref<string | null>(null);
    const stageFilter = ref<string | null>(null);
    const stageErrors = reactive(new Map<string, string>());
    const attaching = ref<FileLinkView | null>(null);
    const today = computed(() => song.value?.today ?? '');

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    const stageTitle = (stage: Pick<StageView, 'key' | 'title'>): string => stage.title ?? t(`stages.${stage.key ?? ''}.title`);

    async function setStageStatus(stage: StageView, status: WorkStatus): Promise<void> {
        stageErrors.delete(stage.id);
        try {
            await api.change('set-stage-status', { stageId: stage.id, status });
        } catch (error) {
            if (error instanceof ApiError && STAGE_ERRORS.has(error.type)) {
                stageErrors.set(stage.id, error.message);
                return;
            }
            fail(error);
        }
    }

    async function renameStage(stage: StageView, title: string): Promise<boolean> {
        const wanted = title.trim().replace(/\s+/g, ' ');
        if (wanted === stageTitle(stage) || (wanted === '' && stage.key === null)) {
            return true;
        }
        try {
            await api.change('rename-stage', { stageId: stage.id, title: wanted === '' ? null : wanted });
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function addStage(title: string): Promise<boolean> {
        const current = song.value;
        const wanted = title.trim().replace(/\s+/g, ' ');
        if (current === null || wanted === '') {
            return false;
        }
        try {
            await api.change('add-stage', { songId: current.id, title: wanted, position: null });
            toast.success(t('song.stage.added', { stage: wanted }));
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function restoreStage(stage: StageView, songId: string): Promise<void> {
        const title = stageTitle(stage);
        const before = new Set(song.value?.stages.map((entry) => entry.id) ?? []);
        const updated = await api.change('add-stage', { songId, title, position: stage.position });
        const created = updated.stages.find((entry) => !before.has(entry.id));
        if (created !== undefined && stage.status !== 'todo') {
            await api.change('set-stage-status', { stageId: created.id, status: stage.status });
        }
        if (created !== undefined && stage.notes !== null) {
            await api.change('describe-stage', { stageId: created.id, notes: stage.notes });
        }
    }

    async function removeStage(stage: StageView): Promise<void> {
        const current = song.value;
        if (current === null) {
            return;
        }
        const title = stageTitle(stage);
        const count = stage.files.length;
        const confirmed = await confirm.ask({
            title: t('confirm.removeStage.title', { stage: title }),
            body: t('confirm.removeStage.body', { n: count }, count),
            action: t('confirm.removeStage.action'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('remove-stage', { stageId: stage.id });
            if (stageFilter.value === stage.id) {
                stageFilter.value = null;
            }
            const message = count === 0 ? t('song.stage.removedEmpty', { stage: title }) : t('song.stage.removed', { stage: title });
            toast.success(
                message,
                stage.key === null && count === 0
                    ? { label: t('common.undo'), run: () => restoreStage(stage, current.id).catch(fail) }
                    : null,
            );
        } catch (error) {
            fail(error);
        }
    }

    async function reorderStages(ids: string[]): Promise<boolean> {
        const current = song.value;
        if (current === null) {
            return false;
        }
        try {
            await api.change('reorder-stages', { songId: current.id, stageIds: ids });
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function moveStage(index: number, delta: -1 | 1): Promise<boolean> {
        const current = song.value;
        const ids =
            current === null
                ? null
                : moved(
                      current.stages.map((stage) => stage.id),
                      index,
                      delta,
                  );
        return ids === null ? false : reorderStages(ids);
    }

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
            const report = await api.change('link-files', { target, paths: [file.absolutePath], kind: file.kind });
            const created = report.linked[0];
            if (created === undefined) {
                toast.info(t('files.linkedNone', { name }));
                return false;
            }
            if (created.label !== file.label || created.version !== file.version) {
                await api.change('edit-file-link', { linkId: created.id, label: file.label, kind: file.kind, version: file.version });
            }
            await api.change('unlink-file', { linkId: file.id });
            toast.success(t('files.attach.done', { name, target: stage === null ? current.title : stageTitle(stage) }));
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    const page: SongPage = {
        song,
        today,
        editing,
        renaming,
        stageFilter,
        stageErrors,
        stageTitle,
        setStageStatus,
        renameStage,
        addStage,
        removeStage,
        reorderStages,
        moveStage,
        linkToStage,
        linkMasters,
        linkToSong,
        chooseFinal,
        locate,
        play,
        playAsB,
        compare,
        attaching,
        attach,
    };
    provide(KEY, page);
    return page;
}

export function useSongPage(): SongPage {
    const page = inject(KEY, null);
    if (page === null) {
        throw new Error('useSongPage() is used outside a song page.');
    }
    return page;
}
