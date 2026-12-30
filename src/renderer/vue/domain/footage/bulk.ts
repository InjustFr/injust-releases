import type { ClipView, PostKind } from '../../../../contract/views';

export const KEEP = 'keep' as const;
export type Keep = typeof KEEP;

export function common<T>(values: readonly T[]): T | Keep {
    const [first] = values;
    return first !== undefined && values.every((value) => value === first) ? first : KEEP;
}

export const clipTags = (
    clips: readonly Pick<ClipView, 'link' | 'song' | 'kind'>[],
    songId: string | null,
    kind: PostKind | null | Keep,
): { linkId: string; songId: string | null; kind: PostKind | null }[] =>
    clips.map((clip) => ({
        linkId: clip.link.id,
        songId: songId === KEEP ? (clip.song?.id ?? null) : songId,
        kind: kind === KEEP ? clip.kind : kind,
    }));
