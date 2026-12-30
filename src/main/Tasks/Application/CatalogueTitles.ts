import type { Language } from '../../Preferences/Domain/Language';
import type { Platform } from '../../Preferences/Domain/Platform';
import type { PostKind } from '../../Publishing/Domain/PostKind';
import type { StepKey } from '../../Planning/Domain/Template/StepKey';
import type { Day } from '../../Shared/Domain/Day';
import type { StageKey } from '../../Studio/Domain/StageKey';

export const TaskText = {
    TagStudio: 'tag.studio',
    TagPosts: 'tag.posts',
    TagShoot: 'tag.shoot',
    TagCut: 'tag.cut',
    TitleStage: 'title.stage',
    TitlePost: 'title.post',
    TitlePostAlone: 'title.postAlone',
    NameVideo: 'name.video',
    TitleShoot: 'title.shoot',
    TitleShootOne: 'title.shootOne',
    TitleShootSeries: 'title.shootSeries',
    TitleShootSeriesOne: 'title.shootSeriesOne',
    TitleCut: 'title.cut',
    BlockDue: 'block.due',
    BlockDueAlone: 'block.dueAlone',
    BlockNeededBy: 'block.neededBy',
    BlockMixed: 'block.mixed',
    BlockMastered: 'block.mastered',
    BlockCurrent: 'block.current',
    BlockVideo: 'block.video',
    BlockPlatforms: 'block.platforms',
    BlockPlatform: 'block.platform',
    BlockInReleaseWeek: 'block.inReleaseWeek',
    BlockClip: 'block.clip',
    BlockClips: 'block.clips',
    BlockClipReady: 'block.clipReady',
    BlockClipsReady: 'block.clipsReady',
    BlockNoneLeft: 'block.noneLeft',
    BlockShootSong: 'block.shootSong',
    BlockShootFirst: 'block.shootFirst',
    BlockCut: 'block.cut',
    BlockSeries: 'block.series',
    PluginFile: 'pluginFile',
} as const;
export type TaskText = (typeof TaskText)[keyof typeof TaskText];

export interface CatalogueTitles {
    step(language: Language, key: StepKey): string;
    stage(language: Language, key: StageKey): string;
    postKind(language: Language, kind: PostKind): { readonly name: string; readonly how: string; readonly plural: string };
    platform(language: Language, platform: Platform): string;
    day(language: Language, day: Day): string;
    list(language: Language, items: readonly string[]): string;
    text(language: Language, key: TaskText, params?: Readonly<Record<string, string | number>>): string;
}

export function shootTitle(titles: CatalogueTitles, language: Language, n: number, series: string | null): string {
    if (series === null) {
        return titles.text(language, n === 1 ? TaskText.TitleShootOne : TaskText.TitleShoot, { n });
    }
    return titles.text(language, n === 1 ? TaskText.TitleShootSeriesOne : TaskText.TitleShootSeries, { n, series });
}
