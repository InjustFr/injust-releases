import type { ClipView, DayString, PostKind, PostView, PublishingView } from '../../../../contract/views';
import { addDays } from '../dates/days';

export interface PickTarget {
    key: string;
    kind: PostKind | null;
    song: { id: string; title: string } | null;
    seriesId: string | null;
}

export interface PickGroups {
    ready: ClipView[];
    other: ClipView[];
    any: ClipView[];
    unsorted: ClipView[];
}

const PAST_DAYS = 14;
const AHEAD_DAYS = 56;

export const pickedHere = (clip: Pick<ClipView, 'pickedFor'>, key: string): boolean => clip.pickedFor?.key === key;

export const pickedElsewhere = (clip: Pick<ClipView, 'pickedFor'>, key: string): boolean =>
    clip.pickedFor !== null && clip.pickedFor.key !== key;

function listed(clip: ClipView, key: string): boolean {
    return pickedHere(clip, key) || clip.state !== 'used';
}

export function pickGroups(clips: readonly ClipView[], post: PickTarget): PickGroups {
    const groups: PickGroups = { ready: [], other: [], any: [], unsorted: [] };
    const songId = post.song?.id ?? null;
    const ofSeries = (clip: ClipView): number => Number(post.seriesId !== null && clip.seriesId === post.seriesId);
    for (const clip of [...clips].sort((a, b) => ofSeries(b) - ofSeries(a))) {
        if (!listed(clip, post.key)) {
            continue;
        }
        const sameSong = (clip.song?.id ?? null) === songId;
        if (pickedHere(clip, post.key) || (sameSong && (post.kind === null || clip.kind === post.kind))) {
            groups.ready.push(clip);
        } else if (clip.kind === null) {
            groups.unsorted.push(clip);
        } else if (clip.song === null) {
            groups.any.push(clip);
        } else if (sameSong) {
            groups.other.push(clip);
        }
    }
    return groups;
}

export function initialPicks(clips: readonly ClipView[], key: string): string[] {
    return clips.filter((clip) => pickedHere(clip, key)).map((clip) => clip.link.id);
}

export function pickTargetOf(post: Pick<PostView, 'key' | 'kind' | 'song'> & Partial<Pick<PostView, 'series'>>): PickTarget {
    return { key: post.key, kind: post.kind, song: post.song, seriesId: post.series?.id ?? null };
}

const isOpen = (post: PostView): boolean => post.status === 'todo' || post.status === 'in_progress';

export function postChoices(view: Pick<PublishingView, 'posts' | 'missed' | 'late'>, songId: string | null, today: DayString): PostView[] {
    const from = addDays(today, -PAST_DAYS);
    const to = addDays(today, AHEAD_DAYS);
    const seen = new Set<string>();
    return [...view.late, ...view.missed, ...view.posts]
        .filter((post) => {
            if (seen.has(post.key) || !isOpen(post) || post.day < from || post.day > to) {
                return false;
            }
            seen.add(post.key);
            return true;
        })
        .sort(
            (a, b) =>
                Number((b.song?.id ?? null) === songId && songId !== null) - Number((a.song?.id ?? null) === songId && songId !== null) ||
                a.day.localeCompare(b.day) ||
                a.key.localeCompare(b.key),
        );
}
