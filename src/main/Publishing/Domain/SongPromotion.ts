import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { PromotionDayOutOfRange } from './Exception/PromotionDayOutOfRange';
import { ShelvedSongNotPromotable } from './Exception/ShelvedSongNotPromotable';
import { MarkType, type PromotionMark } from './PromotionMark';
import { PromotionTimeline, type CampaignStart, type PromotionStatus } from './PromotionTimeline';
import { PROMOTE_AHEAD_DAYS } from './PublishingConstants';

export interface SongPromotionData {
    songId: Id<'Song'>;
    marks: PromotionMark[];
}

export interface PromotionContext {
    readonly title: string;
    readonly starts: readonly CampaignStart[];
    readonly shelvedOn: Day | null;
}

const byDay = (a: PromotionMark, b: PromotionMark): number => b.day.daysUntil(a.day) || a.createdAt.epochMs() - b.createdAt.epochMs();

export class SongPromotion {
    private constructor(
        private readonly song: Id<'Song'>,
        private markList: readonly PromotionMark[],
    ) {}

    static of(songId: Id<'Song'>, marks: readonly PromotionMark[]): SongPromotion {
        return new SongPromotion(songId, [...marks].sort(byDay));
    }

    static restore(data: SongPromotionData): SongPromotion {
        return SongPromotion.of(data.songId, data.marks);
    }

    toState(): SongPromotionData {
        return { songId: this.song, marks: [...this.markList] };
    }

    songId(): Id<'Song'> {
        return this.song;
    }

    marks(): readonly PromotionMark[] {
        return this.markList;
    }

    timeline(context: PromotionContext): PromotionTimeline {
        return PromotionTimeline.of(this.markList, context.starts, context.shelvedOn);
    }

    isActive(day: Day, context: PromotionContext): boolean {
        return this.timeline(context).isActive(day);
    }

    activeSince(day: Day, context: PromotionContext): Day | null {
        return this.timeline(context).activeSince(day);
    }

    state(today: Day, context: PromotionContext): PromotionStatus {
        return this.timeline(context).state(today);
    }

    startOn(day: Day, context: PromotionContext, today: Day, now: Instant, newId: () => Id<'PromotionMark'>): void {
        if (context.shelvedOn !== null) {
            throw new ShelvedSongNotPromotable(context.title);
        }
        this.check(day, today);
        if (this.isActive(day, context)) {
            return;
        }
        this.markList = this.markList.filter((mark) => !(mark.mark === MarkType.Stop && mark.day.equals(day)));
        if (!this.isActive(day, context)) {
            this.add({ id: newId(), day, mark: MarkType.Start, createdAt: now });
        }
    }

    stopOn(day: Day, context: PromotionContext, today: Day, now: Instant, newId: () => Id<'PromotionMark'>): void {
        this.check(day, today);
        if (!this.isActive(day, context)) {
            return;
        }
        this.markList = this.markList.filter((mark) => !(mark.mark === MarkType.Start && mark.day.equals(day)));
        if (this.isActive(day, context)) {
            this.add({ id: newId(), day, mark: MarkType.Stop, createdAt: now });
        }
    }

    private check(day: Day, today: Day): void {
        const ahead = today.daysUntil(day);
        if (ahead < 0 || ahead > PROMOTE_AHEAD_DAYS) {
            throw new PromotionDayOutOfRange();
        }
    }

    private add(mark: PromotionMark): void {
        this.markList = [...this.markList.filter((candidate) => !candidate.day.equals(mark.day)), mark].sort(byDay);
    }
}
