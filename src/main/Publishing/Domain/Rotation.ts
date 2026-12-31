import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Song } from '../../Studio/Domain/Song';
import { PromotionPhase } from './PromotionPhase';
import { PromotionPhases } from './PromotionPhases';

export interface RotationFacts {
    isActive(songId: Id<'Song'>, day: Day): boolean;
    activeSince(songId: Id<'Song'>, day: Day): Day | null;
    phaseOf(songId: Id<'Song'>, day: Day): PromotionPhase;
    newest(songId: Id<'Song'>): Day | null;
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
    private currentDay = NO_DAY;
    private readonly songsToday = new Set<string>();
    private lastOut: boolean | null = null;

    constructor(
        private readonly songs: readonly Song[],
        private readonly facts: RotationFacts,
    ) {}

    record(day: Day, songId: Id<'Song'>): void {
        this.enter(day);
        this.songsToday.add(songId);
        this.lastDay.set(songId, day.epochDays());
        this.lastOut = this.isOut(songId, day);
    }

    choose(day: Day): Id<'Song'> | null {
        this.enter(day);
        const active = this.songs.filter((song) => this.facts.isActive(song.id(), day));
        const rest = active.filter((song) => !this.songsToday.has(song.id()));
        const featured = rest.length > 0 ? rest : active;
        const other = featured.filter((song) => this.isOut(song.id(), day) !== this.lastOut);
        const pool = this.lastOut !== null && other.length > 0 ? other : featured;
        return (
            pool
                .map((song) => this.candidate(song, day))
                .sort(compareCandidates)[0]
                ?.song.id() ?? null
        );
    }

    private isOut(songId: Id<'Song'>, day: Day): boolean {
        return this.facts.phaseOf(songId, day) !== PromotionPhase.Pre;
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
}
