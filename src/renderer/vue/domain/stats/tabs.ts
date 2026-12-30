import type { StatsView } from '../../../../contract/views';

export type StatsTabId = 'all' | 'platforms' | 'videos' | 'spotify' | 'files';

type TabContent = Pick<StatsView, 'all' | 'overview' | 'progression' | 'bySeries' | 'bySong' | 'byKind' | 'videos' | 'spotifySongs'>;

export function statsTabs(view: TabContent): StatsTabId[] {
    const tabs: [StatsTabId, boolean][] = [
        ['all', view.all !== null],
        ['platforms', view.overview.social.length > 0 || view.progression.months.length > 0],
        ['videos', [view.bySeries, view.bySong, view.byKind, view.videos].some((rows) => rows.length > 0)],
        ['spotify', view.overview.spotify !== null || view.progression.spotify !== null || view.spotifySongs.length > 0],
        ['files', true],
    ];
    return tabs.filter(([, filled]) => filled).map(([id]) => id);
}

export function statsTabOf(value: unknown, shown: readonly StatsTabId[]): StatsTabId {
    return shown.find((tab) => tab === value) ?? shown[0] ?? 'files';
}
