import type { Id } from '../../Shared/Domain/Id';
import { PostKind } from './PostKind';

export interface GuessSong {
    readonly id: Id<'Song'>;
    readonly title: string;
}

export interface ClipGuessResult {
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
}

const KIND_WORDS: readonly [PostKind, readonly string[]][] = [
    [PostKind.TracklistMontage, ['tracklist', 'trackbytrack', 'track by track', 'titre par titre']],
    [PostKind.HowToPlay, ['howto', 'how to', 'tuto', 'tutorial', 'lesson', 'lecon', 'apprendre', 'cours']],
    [PostKind.StrippedVersion, ['stripped', 'acoustic', 'acoustique', 'unplugged', 'depouille']],
    [PostKind.BassPlaythrough, ['bass', 'basse', 'bassplaythrough']],
    [PostKind.GuitarPlaythrough, ['playthrough', 'pt', 'guitar', 'guitare', 'gtr']],
    [PostKind.VocalTake, ['vocal', 'vocals', 'vox', 'voix', 'chant', 'scream']],
    [PostKind.Performance, ['perf', 'performance', 'live']],
    [PostKind.LyricClip, ['lyric', 'lyrics', 'paroles']],
    [PostKind.SongStory, ['story', 'histoire', 'facecam', 'talk', 'interview']],
    [PostKind.TeaserSnippet, ['teaser']],
    [PostKind.Countdown, ['countdown', 'decompte']],
    [PostKind.OutNow, ['outnow', 'out now', 'dispo', 'disponible']],
    [PostKind.PresavePush, ['presave', 'pre save', 'presauvegarde']],
    [PostKind.MoodBroll, ['broll', 'b roll', 'mood', 'ambiance', 'cinematic']],
    [PostKind.Blooper, ['blooper', 'bloopers', 'outtake', 'outtakes', 'fail', 'betisier']],
    [PostKind.StudioBts, ['bts', 'behind', 'coulisses', 'backstage', 'studio', 'session']],
    [PostKind.ToneClip, ['tone', 'neural', 'preset', 'ampsim']],
    [PostKind.LayerBreakdown, ['layers', 'layer', 'breakdown', 'couches']],
    [PostKind.GearSetup, ['gear', 'setup', 'matos', 'pedalboard']],
];

const KIND_PHRASES: readonly [PostKind, readonly (readonly string[])[]][] = KIND_WORDS.map(([kind, phrases]) => [
    kind,
    phrases.map((phrase) => phrase.split(' ')),
]);

const MIN_INITIALS = 2;

export function clipWords(text: string): string[] {
    return text
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/['’ʼ]/gu, '')
        .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
        .replace(/(\p{L})(\p{N})/gu, '$1 $2')
        .replace(/(\p{N})(\p{L})/gu, '$1 $2')
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word.length > 0);
}

const withoutExtension = (path: string): string => path.replace(/\.[^./]+$/u, '');

function contains(words: readonly string[], phrase: readonly string[]): boolean {
    if (phrase.length === 0 || phrase.length > words.length) {
        return false;
    }
    for (let start = 0; start + phrase.length <= words.length; start += 1) {
        if (phrase.every((word, offset) => words[start + offset] === word)) {
            return true;
        }
    }
    return false;
}

const initialsOf = (title: string): string =>
    clipWords(title)
        .map((word) => word[0] ?? '')
        .join('');

function guessKind(words: readonly string[]): PostKind | null {
    return KIND_PHRASES.find(([, phrases]) => phrases.some((phrase) => contains(words, phrase)))?.[0] ?? null;
}

function guessSong(words: readonly string[], songs: readonly GuessSong[]): Id<'Song'> | null {
    const size = (title: readonly string[]): [number, number] => [title.length, title.join('').length];
    const byTitle = songs
        .map((song) => ({ song, title: clipWords(song.title) }))
        .filter((entry) => contains(words, entry.title))
        .map((entry) => ({ ...entry, size: size(entry.title) }))
        .sort((a, b) => b.size[0] - a.size[0] || b.size[1] - a.size[1]);
    const [best, second] = byTitle;
    if (best !== undefined) {
        const tied = second?.size[0] === best.size[0] && second.size[1] === best.size[1];
        return tied ? null : best.song.id;
    }
    const initials = songs.map((song) => ({ song, initials: initialsOf(song.title) }));
    const matches = initials.filter((entry) => entry.initials.length >= MIN_INITIALS && words.includes(entry.initials));
    const [only] = matches;
    if (only !== undefined && initials.filter((entry) => entry.initials === only.initials).length === 1) {
        return only.song.id;
    }
    const [single, other] = songs;
    return single !== undefined && other === undefined ? single.id : null;
}

export const ClipGuess = {
    guess(relativePath: string, songs: readonly GuessSong[]): ClipGuessResult {
        const words = clipWords(withoutExtension(relativePath));
        return { songId: guessSong(words, songs), kind: guessKind(words) };
    },
};
