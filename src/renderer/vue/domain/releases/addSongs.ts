import type { SongState, SongSummaryView } from '../../../../contract/views';
import { inkOf, type Ink } from '../songs/ink';

export type SongGroup = 'inProgress' | 'ideas' | 'finished';

export interface SongOption {
    id: string;
    title: string;
    ink: Ink;
}

const GROUP_OF: Record<SongState, SongGroup> = { in_progress: 'inProgress', idea: 'ideas', shelved: 'ideas', finished: 'finished' };
const ORDER: readonly SongGroup[] = ['inProgress', 'ideas', 'finished'];

export const searchable = (text: string): string =>
    text
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[’']/g, "'")
        .toLocaleLowerCase()
        .trim();

export function songOptions(
    songs: readonly SongSummaryView[],
    onRelease: ReadonlySet<string>,
    query: string,
): { group: SongGroup; options: SongOption[] }[] {
    const wanted = searchable(query);
    const candidates = songs.filter((song) => !onRelease.has(song.id) && (wanted === '' || searchable(song.title).includes(wanted)));
    return ORDER.map((group) => ({
        group,
        options: candidates
            .filter((song) => GROUP_OF[song.state] === group)
            .sort((a, b) => b.progress - a.progress || a.title.localeCompare(b.title))
            .map((song) => ({ id: song.id, title: song.title, ink: inkOf(song) })),
    })).filter((entry) => entry.options.length > 0);
}

export function newTitle(query: string): string | null {
    const title = query.trim().replace(/\s+/g, ' ');
    if (title === '') {
        return null;
    }
    return title;
}
