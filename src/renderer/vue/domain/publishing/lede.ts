import type { DayString, Platform, PromotedSongView, PublishingView } from '../../../../contract/views';

export type CadencePart =
    | { key: 'publishing.lede.cadence'; n: number; first: Platform; others: Platform[] }
    | { key: 'publishing.lede.cadenceOne'; n: number; first: Platform };

export type RotationPart =
    | { key: 'publishing.lede.rotation'; songs: string[] }
    | { key: 'publishing.lede.rotationJoins'; songs: string[]; song: string; day: DayString }
    | { key: 'publishing.lede.waiting'; song: string; day: DayString }
    | { key: 'publishing.lede.none' }
    | { key: 'publishing.lede.noneNow' };

export type LedeSource = Pick<PublishingView, 'settings' | 'songs' | 'stopped'>;

export function cadencePart(settings: LedeSource['settings']): CadencePart {
    const [first = 'instagram', ...others] = settings.platforms;
    return others.length === 0
        ? { key: 'publishing.lede.cadenceOne', n: settings.everyDays, first }
        : { key: 'publishing.lede.cadence', n: settings.everyDays, first, others };
}

function firstWaiting(songs: readonly PromotedSongView[]): { song: string; day: DayString } | null {
    let found: { song: string; day: DayString } | null = null;
    for (const song of songs) {
        if (song.state === 'waiting' && song.joinsOn !== null && (found === null || song.joinsOn < found.day)) {
            found = { song: song.song.title, day: song.joinsOn };
        }
    }
    return found;
}

export function rotationPart(view: LedeSource): RotationPart {
    const active = view.songs.filter((song) => song.state === 'active').map((song) => song.song.title);
    const waiting = firstWaiting(view.songs);
    if (active.length > 0) {
        return waiting === null
            ? { key: 'publishing.lede.rotation', songs: active }
            : { key: 'publishing.lede.rotationJoins', songs: active, song: waiting.song, day: waiting.day };
    }
    if (waiting !== null) {
        return { key: 'publishing.lede.waiting', song: waiting.song, day: waiting.day };
    }
    const before = view.stopped.length > 0 || view.songs.some((song) => song.state === 'stopped');
    return before ? { key: 'publishing.lede.noneNow' } : { key: 'publishing.lede.none' };
}

export function publishingLede(view: LedeSource): [CadencePart, RotationPart] {
    return [cadencePart(view.settings), rotationPart(view)];
}
