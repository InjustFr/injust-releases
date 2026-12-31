import { Day } from '../../Shared/Domain/Day';
import { isId, type Id } from '../../Shared/Domain/Id';
import { PostOrigin } from './PostOrigin';

const RHYTHM = /^r:([0-9A-HJKMNP-TV-Z]{26}|\d{4}-\d{2}-\d{2})$/;
const WEEK = /^w:([0-9A-HJKMNP-TV-Z]{26}):(-1|0|1):([0-2])$/;
const STEP = /^s:([0-9A-HJKMNP-TV-Z]{26})$/;
const EPISODE = /^e:([0-9A-HJKMNP-TV-Z]{26}):(\d{4}-\d{2}-\d{2})([a-z]?)$/;

export type WeekOffset = -1 | 0 | 1;

export class PostKey {
    private constructor(
        readonly origin: PostOrigin,
        private readonly raw: string,
    ) {}

    static rhythm(postId: Id<'Post'>): PostKey {
        return new PostKey(PostOrigin.Rhythm, `r:${postId}`);
    }

    static week(releaseId: Id<'Release'>, offset: WeekOffset, n: number): PostKey {
        if (!Number.isInteger(n) || n < 0 || n > 2) {
            throw new RangeError(`Not a release-week post number: ${String(n)}`);
        }
        return new PostKey(PostOrigin.Week, `w:${releaseId}:${String(offset)}:${String(n)}`);
    }

    static step(stepId: Id<'PlanStep'>): PostKey {
        return new PostKey(PostOrigin.Step, `s:${stepId}`);
    }

    static episode(seriesId: Id<'Series'>, day: Day, suffix = ''): PostKey {
        return new PostKey(PostOrigin.Episode, `e:${seriesId}:${day.toString()}${suffix}`);
    }

    static added(postId: Id<'Post'>): PostKey {
        return new PostKey(PostOrigin.Added, postId);
    }

    static parse(raw: string): PostKey {
        const rhythm = RHYTHM.exec(raw);
        if (rhythm !== null) {
            if (!isId(rhythm[1] ?? '')) {
                Day.of(rhythm[1] ?? '');
            }
            return new PostKey(PostOrigin.Rhythm, raw);
        }
        const week = WEEK.exec(raw);
        if (week !== null && isId(week[1] ?? '')) {
            return new PostKey(PostOrigin.Week, raw);
        }
        const step = STEP.exec(raw);
        if (step !== null && isId(step[1] ?? '')) {
            return new PostKey(PostOrigin.Step, raw);
        }
        const episode = EPISODE.exec(raw);
        if (episode !== null && isId(episode[1] ?? '')) {
            return PostKey.episode(episode[1] as Id<'Series'>, Day.of(episode[2] ?? ''), episode[3]);
        }
        if (isId(raw)) {
            return new PostKey(PostOrigin.Added, raw);
        }
        throw new RangeError(`Not a post key: ${raw}`);
    }

    releaseId(): Id<'Release'> | null {
        return this.origin === PostOrigin.Week ? (this.raw.split(':')[1] as Id<'Release'>) : null;
    }

    stepId(): Id<'PlanStep'> | null {
        return this.origin === PostOrigin.Step ? (this.raw.slice(2) as Id<'PlanStep'>) : null;
    }

    seriesId(): Id<'Series'> | null {
        return this.origin === PostOrigin.Episode ? (this.raw.split(':')[1] as Id<'Series'>) : null;
    }

    episodeDay(): Day | null {
        return this.origin === PostOrigin.Episode ? Day.of((this.raw.split(':')[2] ?? '').slice(0, 10)) : null;
    }

    rhythmDay(): Day | null {
        const day = /^r:(\d{4}-\d{2}-\d{2})$/.exec(this.raw)?.[1];
        return day === undefined ? null : Day.of(day);
    }

    isSlot(): boolean {
        return this.origin === PostOrigin.Rhythm || this.origin === PostOrigin.Week || this.origin === PostOrigin.Episode;
    }

    isEpisode(): boolean {
        return this.origin === PostOrigin.Episode;
    }

    isStep(): boolean {
        return this.origin === PostOrigin.Step;
    }

    isWeek(): boolean {
        return this.origin === PostOrigin.Week;
    }

    equals(other: PostKey): boolean {
        return this.raw === other.raw;
    }

    toString(): string {
        return this.raw;
    }
}
