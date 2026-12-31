import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { WorkStatus } from '../../Shared/Domain/WorkStatus';
import type { StatSource } from './StatSource';

export interface MatchSong {
    readonly id: Id<'Song'>;
    readonly title: string;
    readonly versionLabel: string | null;
    readonly shelved: boolean;
    readonly releaseDays: readonly Day[];
}

export interface MatchPost {
    readonly key: string;
    readonly day: Day;
    readonly songId: Id<'Song'> | null;
    readonly status: WorkStatus;
    readonly order: number;
}

export interface StatMatchContext {
    readonly today: Day;
    readonly songs: readonly MatchSong[];
    readonly posts: readonly MatchPost[];
    readonly platforms: readonly StatSource[];
}
