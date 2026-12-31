import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { ClipFacts } from './ClipSources';

interface Stocked {
    readonly readyOn: Day;
    readonly usedOn: Day | null;
}

export class FootageStock {
    private readonly catalogue = new Map<string, Day>();
    private readonly ready = new Map<string, Stocked[]>();
    private readonly consumed = new Map<string, number>();

    private constructor(clips: readonly ClipFacts[], picked: (clip: ClipFacts) => boolean) {
        for (const clip of clips) {
            if (clip.songId === null) {
                continue;
            }
            const first = this.catalogue.get(clip.songId);
            if (first === undefined || clip.readyOn.isBefore(first)) {
                this.catalogue.set(clip.songId, clip.readyOn);
            }
            if (!picked(clip)) {
                this.ready.set(clip.songId, [...(this.ready.get(clip.songId) ?? []), { readyOn: clip.readyOn, usedOn: clip.usedOn }]);
            }
        }
    }

    static of(clips: readonly ClipFacts[], picked: (clip: ClipFacts) => boolean): FootageStock {
        return new FootageStock(clips, picked);
    }

    static empty(): FootageStock {
        return new FootageStock([], () => false);
    }

    catalogueDay(songId: Id<'Song'>): Day | null {
        return this.catalogue.get(songId) ?? null;
    }

    governs(songId: Id<'Song'>, day: Day): boolean {
        const first = this.catalogueDay(songId);
        return first !== null && !first.isAfter(day);
    }

    pool(songId: Id<'Song'>, day: Day): number {
        return (this.ready.get(songId) ?? []).filter(
            (clip) => !clip.readyOn.isAfter(day) && (clip.usedOn === null || clip.usedOn.isAfter(day)),
        ).length;
    }

    left(songId: Id<'Song'>, day: Day): number {
        return this.pool(songId, day) - (this.consumed.get(songId) ?? 0);
    }

    record(day: Day, songId: Id<'Song'>, picked: boolean): void {
        const first = this.catalogueDay(songId);
        if (picked || first === null || day.isBefore(first) || this.left(songId, day) <= 0) {
            return;
        }
        this.consumed.set(songId, (this.consumed.get(songId) ?? 0) + 1);
    }
}
