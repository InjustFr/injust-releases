import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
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

const variantKeys = (song: MatchSong): string[] =>
    song.versionLabel === null
        ? []
        : [TitleKey.key(`${song.title} - ${song.versionLabel}`), TitleKey.key(`${song.title} (${song.versionLabel})`)];

export const SongMatcher = {
    match(hint: SongHint, songs: readonly MatchSong[]): SongMatch {
        const open = songs.filter((song) => !song.shelved);
        const key = TitleKey.key(hint.title);
        const same = open.filter((song) => TitleKey.key(song.title) === key);
        const variants = open.filter((song) => variantKeys(song).includes(key));
        const exact = [...same, ...variants.filter((song) => !same.includes(song))];
        const [only] = exact;
        if (exact.length === 1 && only !== undefined) {
            return { songId: only.id, suggestions: [] };
        }
        if (exact.length > 1) {
            const plain = variants.length === 0 ? same.filter((song) => song.versionLabel === null) : [];
            const [original] = plain;
            if (plain.length === 1 && original !== undefined) {
                return { songId: original.id, suggestions: [] };
            }
            const dated = exact.filter((song) => releasedOn(song, hint.releaseDate));
            const [one] = dated;
            return dated.length === 1 && one !== undefined
                ? { songId: one.id, suggestions: [] }
                : { songId: null, suggestions: unique(exact) };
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
