import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { ClipFacts, ClipSource } from './ClipSources';
import type { PostKind } from './PostKind';
import { PostKinds } from './PostKinds';

interface Stocked {
    readonly readyOn: Day;
    readonly usedOn: Day | null;
}

const keyOf = (songId: string, kind: PostKind): string => `${songId}\u0000${kind}`;
const originOf = (songId: string, source: ClipSource, releaseId: string): string => `${songId}\u0000${source}\u0000${releaseId}`;

export class FootageStock {
    private readonly catalogue = new Map<string, Day>();
    private readonly ready = new Map<string, Stocked[]>();
    private readonly origins = new Set<string>();
    private readonly consumed = new Map<string, number>();

    private constructor(clips: readonly ClipFacts[], picked: (clip: ClipFacts) => boolean) {
        for (const clip of clips) {
            if (clip.songId === null || clip.kind === null) {
                continue;
            }
            if (clip.releaseId !== null) {
                this.origins.add(originOf(clip.songId, clip.source, clip.releaseId));
            }
            if (!PostKinds.isShootOnly(clip.kind)) {
                continue;
            }
            const key = keyOf(clip.songId, clip.kind);
            const first = this.catalogue.get(key);
            if (first === undefined || clip.readyOn.isBefore(first)) {
                this.catalogue.set(key, clip.readyOn);
            }
            if (!picked(clip)) {
                this.ready.set(key, [...(this.ready.get(key) ?? []), { readyOn: clip.readyOn, usedOn: clip.usedOn }]);
            }
        }
    }

    static of(clips: readonly ClipFacts[], picked: (clip: ClipFacts) => boolean): FootageStock {
        return new FootageStock(clips, picked);
    }

    static empty(): FootageStock {
        return new FootageStock([], () => false);
    }

    catalogueDay(songId: Id<'Song'>, kind: PostKind): Day | null {
        return this.catalogue.get(keyOf(songId, kind)) ?? null;
    }

    governs(songId: Id<'Song'>, kind: PostKind, day: Day): boolean {
        const first = this.catalogueDay(songId, kind);
        return first !== null && !first.isAfter(day);
    }

    pool(songId: Id<'Song'>, kind: PostKind, day: Day): number {
        return (this.ready.get(keyOf(songId, kind)) ?? []).filter(
            (clip) => !clip.readyOn.isAfter(day) && (clip.usedOn === null || clip.usedOn.isAfter(day)),
        ).length;
    }

    left(songId: Id<'Song'>, kind: PostKind, day: Day): number {
        return this.pool(songId, kind, day) - (this.consumed.get(keyOf(songId, kind)) ?? 0);
    }

    hasClipFrom(songId: Id<'Song'>, source: ClipSource, releaseId: Id<'Release'>): boolean {
        return this.origins.has(originOf(songId, source, releaseId));
    }

    record(day: Day, songId: Id<'Song'>, kind: PostKind, picked: boolean): void {
        const first = this.catalogueDay(songId, kind);
        if (picked || first === null || day.isBefore(first)) {
            return;
        }
        const key = keyOf(songId, kind);
        this.consumed.set(key, (this.consumed.get(key) ?? 0) + 1);
    }
}
