import type { ClipView, SongRefView } from '../../../../contract/views';

export const CLIP_FILTERS = ['all', 'ready', 'picked', 'used', 'unsorted'] as const;

export type ClipFilter = (typeof CLIP_FILTERS)[number];

export type ClipGroup =
    | { type: 'song'; key: string; song: SongRefView; clips: ClipView[] }
    | { type: 'any'; key: 'any'; clips: ClipView[] }
    | { type: 'unsorted'; key: 'unsorted'; clips: ClipView[] };

export function clipFilter(value: unknown): ClipFilter {
    return typeof value === 'string' && (CLIP_FILTERS as readonly string[]).includes(value) ? (value as ClipFilter) : 'all';
}

export function shows(clip: Pick<ClipView, 'state'>, filter: ClipFilter): boolean {
    return filter === 'all' || clip.state === filter;
}

export function clipGroups(clips: readonly ClipView[], filter: ClipFilter): ClipGroup[] {
    const songs = new Map<string, Extract<ClipGroup, { type: 'song' }>>();
    const any: ClipView[] = [];
    const unsorted: ClipView[] = [];
    for (const clip of clips) {
        if (!shows(clip, filter)) {
            continue;
        }
        if (clip.kind === null) {
            unsorted.push(clip);
        } else if (clip.song === null) {
            any.push(clip);
        } else {
            const group = songs.get(clip.song.id) ?? { type: 'song' as const, key: `song-${clip.song.id}`, song: clip.song, clips: [] };
            group.clips.push(clip);
            songs.set(clip.song.id, group);
        }
    }
    return [
        ...songs.values(),
        ...(any.length > 0 ? [{ type: 'any' as const, key: 'any' as const, clips: any }] : []),
        ...(unsorted.length > 0 ? [{ type: 'unsorted' as const, key: 'unsorted' as const, clips: unsorted }] : []),
    ];
}

export function unsortedCount(clips: readonly Pick<ClipView, 'state'>[]): number {
    return clips.filter((clip) => clip.state === 'unsorted').length;
}

export function lowerFirst(text: string): string {
    const [first = '', second = ''] = text;
    return second !== '' && second === second.toLocaleUpperCase() && second !== second.toLocaleLowerCase()
        ? text
        : first.toLocaleLowerCase() + text.slice(first.length);
}
