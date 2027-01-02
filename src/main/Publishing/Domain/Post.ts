import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { OptionalText } from '../../Shared/Domain/OptionalText';
import { Title } from '../../Shared/Domain/Title';
import { WorkStatus, WorkStatuses } from '../../Shared/Domain/WorkStatus';
import { EmptyPost } from './Exception/EmptyPost';
import { PostDayOutOfRange } from './Exception/PostDayOutOfRange';
import { PostKey } from './PostKey';
import type { PostKind } from './PostKind';
import { POST_DAY_RANGE, POST_NOTES_MAX, POST_TITLE_MAX } from './PublishingConstants';
import { VideoProgress } from './VideoProgress';

export interface PostData {
    id: Id<'Post'>;
    slot: PostKey | null;
    day: Day;
    blank: boolean;
    songId: Id<'Song'> | null;
    kind: PostKind | null;
    title: string | null;
    notes: string | null;
    status: WorkStatus;
    completedAt: Instant | null;
    shotAt: Instant | null;
    cutAt: Instant | null;
    shootId: Id<'Shoot'> | null;
    seriesId: Id<'Series'> | null;
    episodeFrom: Day | null;
    coversDay: Day | null;
    createdAt: Instant;
    updatedAt: Instant;
}

export interface PostSource {
    readonly day: Day;
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
    readonly seriesId?: Id<'Series'> | null;
    readonly episodeFrom?: Day | null;
}

export interface PostContent {
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
    readonly title: string | null;
    readonly notes: string | null;
    readonly seriesId?: Id<'Series'> | null;
}

interface PostFields {
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
    readonly title: string | null;
    readonly notes: string | null;
    readonly seriesId: Id<'Series'> | null;
}

function checkedDay(day: Day, today: Day): Day {
    if (Math.abs(today.daysUntil(day)) > POST_DAY_RANGE) {
        throw new PostDayOutOfRange();
    }
    return day;
}

function content(raw: PostContent, seriesId: Id<'Series'> | null): PostFields {
    const title = raw.title === null ? '' : Title.normalize(raw.title, POST_TITLE_MAX);
    if (raw.songId === null && title === '' && seriesId === null) {
        throw new EmptyPost();
    }
    return {
        songId: raw.songId,
        kind: raw.kind,
        title: title === '' ? null : title,
        notes: OptionalText.of(raw.notes, POST_NOTES_MAX),
        seriesId,
    };
}

export class Post {
    private constructor(private readonly data: PostData) {}

    static fromSlot(id: Id<'Post'>, slot: PostKey, planned: PostSource, now: Instant): Post {
        return Post.planned(id, slot, planned, now, false);
    }

    static filled(id: Id<'Post'>, slot: PostKey, planned: PostSource, now: Instant): Post {
        return Post.planned(id, slot, planned, now, true);
    }

    private static planned(id: Id<'Post'>, slot: PostKey, planned: PostSource, now: Instant, blank: boolean): Post {
        if (!slot.isSlot() && !slot.isStep()) {
            throw new RangeError(`Not a slot: ${slot.toString()}`);
        }
        return new Post({
            id,
            slot,
            day: planned.day,
            blank,
            songId: planned.songId,
            kind: planned.kind,
            title: null,
            notes: null,
            status: WorkStatus.Todo,
            completedAt: null,
            shotAt: null,
            cutAt: null,
            shootId: null,
            seriesId: planned.seriesId ?? null,
            episodeFrom: planned.episodeFrom ?? null,
            coversDay: null,
            createdAt: now,
            updatedAt: now,
        });
    }

    static added(id: Id<'Post'>, day: Day, raw: PostContent, status: WorkStatus, today: Day, now: Instant): Post {
        const fields = content(raw, raw.seriesId ?? null);
        return new Post({
            id,
            slot: null,
            day: checkedDay(day, today),
            blank: false,
            ...fields,
            status,
            completedAt: WorkStatuses.isClosed(status) ? now : null,
            shotAt: null,
            cutAt: null,
            shootId: null,
            episodeFrom: null,
            coversDay: null,
            createdAt: now,
            updatedAt: now,
        });
    }

    static restore(data: PostData): Post {
        return new Post({ ...data });
    }

    toState(): PostData {
        return { ...this.data };
    }

    id(): Id<'Post'> {
        return this.data.id;
    }

    slot(): PostKey | null {
        return this.data.slot;
    }

    key(): PostKey {
        return this.data.slot ?? PostKey.added(this.data.id);
    }

    day(): Day {
        return this.data.day;
    }

    isBlank(): boolean {
        return this.data.blank;
    }

    songId(): Id<'Song'> | null {
        return this.data.songId;
    }

    kind(): PostKind | null {
        return this.data.kind;
    }

    title(): string | null {
        return this.data.title;
    }

    notes(): string | null {
        return this.data.notes;
    }

    status(): WorkStatus {
        return this.data.status;
    }

    completedAt(): Instant | null {
        return this.data.completedAt;
    }

    shotAt(): Instant | null {
        return this.data.shotAt;
    }

    cutAt(): Instant | null {
        return this.data.cutAt;
    }

    shootId(): Id<'Shoot'> | null {
        return this.data.shootId;
    }

    seriesId(): Id<'Series'> | null {
        return this.data.seriesId;
    }

    episodeFrom(): Day | null {
        return this.data.episodeFrom;
    }

    coversDay(): Day | null {
        return this.data.coversDay;
    }

    covering(day: Day, now: Instant): Post {
        return this.data.coversDay?.equals(day) === true ? this : new Post({ ...this.data, coversDay: day, updatedAt: now });
    }

    placed(coversDay: Day | null, episodeFrom: Day | null, now: Instant): Post {
        const sameDay = (a: Day | null, b: Day | null): boolean => a?.toString() === b?.toString();
        return sameDay(this.data.coversDay, coversDay) && sameDay(this.data.episodeFrom, episodeFrom)
            ? this
            : new Post({ ...this.data, coversDay, episodeFrom, updatedAt: now });
    }

    episodeGroup(): string {
        const { episodeFrom, seriesId, slot, id } = this.data;
        return seriesId !== null && episodeFrom !== null && slot?.seriesId() === seriesId ? `${seriesId}:${episodeFrom.toString()}` : id;
    }

    refreshed(kind: PostKind | null, episodeFrom: Day | null, now: Instant): Post {
        const sameEpisode = episodeFrom === null ? this.data.episodeFrom === null : this.data.episodeFrom?.equals(episodeFrom) === true;
        return kind === this.data.kind && sameEpisode ? this : new Post({ ...this.data, kind, episodeFrom, updatedAt: now });
    }

    progress(): VideoProgress {
        if (this.data.cutAt !== null) {
            return VideoProgress.Cut;
        }
        return this.data.shotAt === null ? VideoProgress.Unshot : VideoProgress.Shot;
    }

    createdAt(): Instant {
        return this.data.createdAt;
    }

    updatedAt(): Instant {
        return this.data.updatedAt;
    }

    isOpen(): boolean {
        return WorkStatuses.isOpen(this.data.status);
    }

    isAdded(): boolean {
        return this.data.slot === null;
    }

    isHistoryOf(seriesId: Id<'Series'>): boolean {
        return !this.data.blank && (this.data.seriesId === seriesId || this.data.slot?.seriesId() === seriesId);
    }

    withStatus(status: WorkStatus, now: Instant): Post {
        if (status === this.data.status) {
            return this;
        }
        return new Post({ ...this.data, blank: false, status, completedAt: WorkStatuses.isClosed(status) ? now : null, updatedAt: now });
    }

    withProgress(progress: VideoProgress, now: Instant): Post {
        if (progress === this.progress()) {
            return this;
        }
        const shotAt = progress === VideoProgress.Unshot ? null : (this.data.shotAt ?? now);
        const cutAt = progress === VideoProgress.Cut ? (this.data.cutAt ?? now) : null;
        const shootId = progress === VideoProgress.Unshot ? null : this.data.shootId;
        return new Post({ ...this.data, blank: false, shotAt, cutAt, shootId, updatedAt: now });
    }

    shotIn(shootId: Id<'Shoot'>, now: Instant): Post {
        if (this.data.shootId === shootId) {
            return this;
        }
        return new Post({ ...this.data, blank: false, shotAt: this.data.shotAt ?? now, shootId, updatedAt: now });
    }

    edited(raw: PostContent, now: Instant, open = this.isOpen(), statesProgress = false): Post {
        const seriesId = raw.seriesId === undefined ? this.data.seriesId : raw.seriesId;
        const fields = content(raw, seriesId);
        const newSong = !statesProgress && this.data.songId !== null && fields.songId !== this.data.songId;
        const reshoot = open && (newSong || seriesId !== this.data.seriesId);
        return new Post({
            ...this.data,
            blank: false,
            ...fields,
            ...(reshoot ? { shotAt: null, cutAt: null, shootId: null } : {}),
            updatedAt: now,
        });
    }

    movedTo(day: Day, today: Day, now: Instant): Post {
        return this.onDay(checkedDay(day, today), false, now);
    }

    shiftedTo(day: Day, now: Instant): Post {
        return this.onDay(day, this.data.blank, now);
    }

    blankedOn(day: Day, now: Instant): Post {
        return this.onDay(day, true, now);
    }

    kept(now: Instant): Post {
        return this.data.blank ? new Post({ ...this.data, blank: false, updatedAt: now }) : this;
    }

    refilled(fill: PostSource, now: Instant): Post {
        const seriesId = fill.seriesId ?? null;
        if (
            fill.day.equals(this.data.day) &&
            fill.songId === this.data.songId &&
            fill.kind === this.data.kind &&
            seriesId === this.data.seriesId
        ) {
            return this;
        }
        return new Post({ ...this.data, day: fill.day, songId: fill.songId, kind: fill.kind, seriesId, updatedAt: now });
    }

    private onDay(day: Day, blank: boolean, now: Instant): Post {
        if (day.equals(this.data.day) && blank === this.data.blank) {
            return this;
        }
        return new Post({ ...this.data, day, blank, updatedAt: now });
    }
}
