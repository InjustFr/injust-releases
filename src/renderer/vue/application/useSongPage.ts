import { computed, inject, provide, reactive, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue';
import type { ChoosePathsPurpose } from '../../../contract/channels';
import type { DayString, FileLinkView, SongDetailView, StageView, WorkStatus } from '../../../contract/views';
import { useSongFiles } from './useSongFiles';
import { useSongStages } from './useSongStages';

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
    const editing = ref(false);
    const renaming = ref<string | null>(null);
    const stageFilter = ref<string | null>(null);
    const stageErrors = reactive(new Map<string, string>());
    const attaching = ref<FileLinkView | null>(null);
    const today = computed(() => song.value?.today ?? '');
    const stages = useSongStages(song, stageFilter, stageErrors);

    const page: SongPage = {
        song,
        today,
        editing,
        renaming,
        stageFilter,
        stageErrors,
        attaching,
        ...stages,
        ...useSongFiles(song, stages.stageTitle),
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
