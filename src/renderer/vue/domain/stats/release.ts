import type {
    DayString,
    PlatformFiguresView,
    ReleaseRefView,
    ReleaseResultsView,
    SongRefView,
    StatSource,
} from '../../../../contract/views';
import { isSocial, STAT_SOURCES } from './figures';

export interface SharedGroup {
    release: ReleaseRefView;
    songs: SongRefView[];
}

export function isOut(releaseOn: DayString | null, today: DayString): boolean {
    return releaseOn !== null && releaseOn <= today;
}

export function sharedGroups(results: ReleaseResultsView): SharedGroup[] {
    const groups = new Map<string, SharedGroup>();
    for (const entry of results.spotify[0]?.sharedSongs ?? []) {
        const known = groups.get(entry.release.id) ?? { release: entry.release, songs: [] };
        if (!known.songs.some((song) => song.id === entry.song.id)) {
            known.songs.push(entry.song);
        }
        groups.set(entry.release.id, known);
    }
    return [...groups.values()];
}

export function uncovered(results: ReleaseResultsView | null): StatSource[] {
    const spotify = results !== null && (results.spotify.length > 0 || results.window !== null);
    const social = new Set((results?.platforms ?? []).filter((platform) => isSocial(platform.source)).map((platform) => platform.source));
    return STAT_SOURCES.filter((source) => (source === 'spotify' ? !spotify : !social.has(source)));
}

export function latestDay(results: ReleaseResultsView | null): { source: StatSource; day: DayString }[] {
    if (results === null) {
        return [];
    }
    const days = new Map<StatSource, DayString>();
    const note = (source: StatSource, day: DayString | null): void => {
        const known = days.get(source);
        if (day !== null && day !== '' && (known === undefined || day > known)) {
            days.set(source, day);
        }
    };
    results.spotify.forEach((period) => {
        note('spotify', period.asOf);
    });
    results.platforms.forEach((platform: PlatformFiguresView) => {
        note(platform.source, platform.asOf);
    });
    return STAT_SOURCES.flatMap((source) => {
        const day = days.get(source);
        return day === undefined ? [] : [{ source, day }];
    });
}
