import type { SongSummaryView } from '../../../../contract/views';

export const STUDIO_MAX = 8;

export function studioSongs(focus: readonly SongSummaryView[], songs: readonly SongSummaryView[], max = STUDIO_MAX): SongSummaryView[] {
    const listed = new Set(focus.map((song) => song.id));
    const others = songs
        .filter((song) => song.state === 'in_progress' && !listed.has(song.id))
        .map((song, index) => ({ song, index }))
        .sort((a, b) => b.song.progress - a.song.progress || a.index - b.index)
        .map(({ song }) => song);
    return [...focus, ...others].slice(0, max);
}

export function ideaCount(songs: readonly Pick<SongSummaryView, 'state'>[]): number {
    return songs.filter((song) => song.state === 'idea').length;
}
