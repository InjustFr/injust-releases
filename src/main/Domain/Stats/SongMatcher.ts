import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { MatchSong } from './StatMatchContext';
import { STAT_SUGGESTIONS_MAX } from './StatLimits';
import type { SongHint } from './StatRecord';
import { TitleKey } from './TitleKey';

export interface SongMatch {
    readonly songId: Id<'Song'> | null;
    readonly suggestions: readonly Id<'Song'>[];
}

const releasedOn = (song: MatchSong, day: Day | null): boolean =>
    day !== null && song.releaseDays.some((releaseDay) => releaseDay.equals(day));

const unique = (songs: readonly MatchSong[]): Id<'Song'>[] => [...new Set(songs.map((song) => song.id))].slice(0, STAT_SUGGESTIONS_MAX);

export const SongMatcher = {
    match(hint: SongHint, songs: readonly MatchSong[]): SongMatch {
        const open = songs.filter((song) => !song.shelved);
        const key = TitleKey.key(hint.title);
        const same = open.filter((song) => TitleKey.key(song.title) === key);
        const [only] = same;
        if (same.length === 1 && only !== undefined) {
            return { songId: only.id, suggestions: [] };
        }
        if (same.length > 1) {
            const dated = same.filter((song) => releasedOn(song, hint.releaseDate));
            const [one] = dated;
            return dated.length === 1 && one !== undefined
                ? { songId: one.id, suggestions: [] }
                : { songId: null, suggestions: unique(same) };
        }
        const loose = TitleKey.looseKey(hint.title);
        const alike = open.filter((song) => TitleKey.looseKey(song.title) === loose);
        const [single] = alike;
        if (alike.length === 1 && single !== undefined && releasedOn(single, hint.releaseDate)) {
            return { songId: single.id, suggestions: [] };
        }
        return { songId: null, suggestions: unique([...alike, ...open.filter((song) => releasedOn(song, hint.releaseDate))]) };
    },
};
