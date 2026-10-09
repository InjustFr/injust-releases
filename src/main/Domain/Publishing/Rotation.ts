import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { Song } from '../Studio/Song';
import type { Footage } from './Footage';
import { PostKind } from './PostKind';
import { PostKinds } from './PostKinds';
import type { PromotionPhase } from './PromotionPhase';
import { PromotionPhases } from './PromotionPhases';
import { RECENT_KINDS } from './PublishingConstants';

export interface RotationFacts {
    isActive(songId: Id<'Song'>, day: Day): boolean;
    activeSince(songId: Id<'Song'>, day: Day): Day | null;
    phaseOf(songId: Id<'Song'>, day: Day): PromotionPhase;
    newest(songId: Id<'Song'>): Day | null;
}

export interface RotationChoice {
    readonly songId: Id<'Song'>;
    readonly kind: PostKind;
}

interface RhythmEntry {
    readonly kind: PostKind;
    readonly phase: PromotionPhase;
}

interface Candidate {
    readonly song: Song;
    readonly score: number;
    readonly weight: number;
    readonly last: number;
    readonly newest: number;
}

const NO_DAY = Number.MIN_SAFE_INTEGER;

const compareCandidates = (a: Candidate, b: Candidate): number =>
    b.score - a.score ||
    b.weight - a.weight ||
    a.last - b.last ||
    b.newest - a.newest ||
    a.song.createdAt().epochMs() - b.song.createdAt().epochMs() ||
    (a.song.id() < b.song.id() ? -1 : a.song.id() > b.song.id() ? 1 : 0);

export class Rotation {
    private readonly lastDay = new Map<string, number>();
    private readonly kinds = new Map<string, PostKind[]>();
    private readonly rhythm = new Map<string, RhythmEntry[]>();
    private currentDay = NO_DAY;
    private readonly songsToday = new Set<string>();
    private previousKind: PostKind | null = null;

    constructor(
        private readonly songs: readonly Song[],
        private readonly facts: RotationFacts,
        private readonly footage: Footage,
    ) {}

    record(day: Day, songId: Id<'Song'>, kind: PostKind, rhythm: boolean): void {
        this.enter(day);
        this.songsToday.add(songId);
        this.lastDay.set(songId, day.epochDays());
        this.kinds.set(songId, [...(this.kinds.get(songId) ?? []), kind].slice(-RECENT_KINDS));
        if (rhythm) {
            const list = this.rhythm.get(songId) ?? [];
            list.push({ kind, phase: this.facts.phaseOf(songId, day) });
            this.rhythm.set(songId, list);
        }
        this.previousKind = kind;
    }

    choose(day: Day): RotationChoice | null {
        this.enter(day);
        const active = this.songs.filter((song) => this.facts.isActive(song.id(), day));
        const rest = active.filter((song) => !this.songsToday.has(song.id()));
        const pool = rest.length > 0 ? rest : active;
        const best = pool.map((song) => this.candidate(song, day)).sort(compareCandidates)[0];
        if (best === undefined) {
            return null;
        }
        return { songId: best.song.id(), kind: this.kindFor(best.song.id(), day) };
    }

    private enter(day: Day): void {
        if (day.epochDays() !== this.currentDay) {
            this.currentDay = day.epochDays();
            this.songsToday.clear();
        }
    }

    private candidate(song: Song, day: Day): Candidate {
        const since = this.facts.activeSince(song.id(), day);
        const posted = this.lastDay.get(song.id()) ?? NO_DAY;
        const last = Math.max(posted, since === null ? NO_DAY : since.epochDays() - 1);
        const weight = PromotionPhases.weightOf(this.facts.phaseOf(song.id(), day));
        return {
            song,
            score: weight * (day.epochDays() - last),
            weight,
            last,
            newest: this.facts.newest(song.id())?.epochDays() ?? NO_DAY,
        };
    }

    private kindFor(songId: Id<'Song'>, day: Day): PostKind {
        const phase = this.facts.phaseOf(songId, day);
        const list = PostKinds.listOf(phase);
        const previous = [...(this.rhythm.get(songId) ?? [])].reverse().find((entry) => entry.phase === phase && list.includes(entry.kind));
        const start = previous === undefined ? 0 : (list.indexOf(previous.kind) + 1) % list.length;
        const order = [...list.slice(start), ...list.slice(0, start)];
        const candidates = order.filter((kind) => this.footage.kindAvailable(kind, songId, day));
        const recent = this.kinds.get(songId) ?? [];
        const before = this.previousKind;
        return (
            candidates.find((kind) => !recent.includes(kind) && kind !== before) ??
            candidates.find((kind) => kind !== before) ??
            candidates[0] ??
            order[0] ??
            PostKind.StudioBts
        );
    }
}
