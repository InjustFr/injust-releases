import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { ClipAlreadyUsed } from './Exception/ClipAlreadyUsed';
import { ClipDayOutOfRange } from './Exception/ClipDayOutOfRange';
import { ClipPicked } from './Exception/ClipPicked';
import type { PostKey } from './PostKey';
import type { PostKind } from './PostKind';
import { CLIP_USED_BACK_DAYS } from './PublishingConstants';

export interface ClipData {
    linkId: Id<'FileLink'>;
    songId: Id<'Song'> | null;
    kind: PostKind | null;
    postKey: PostKey | null;
    usedOn: Day | null;
    createdAt: Instant;
    updatedAt: Instant;
}

export class Clip {
    private constructor(private data: ClipData) {}

    static blank(linkId: Id<'FileLink'>, now: Instant): Clip {
        return new Clip({ linkId, songId: null, kind: null, postKey: null, usedOn: null, createdAt: now, updatedAt: now });
    }

    static restore(data: ClipData): Clip {
        return new Clip({ ...data });
    }

    toState(): ClipData {
        return { ...this.data };
    }

    linkId(): Id<'FileLink'> {
        return this.data.linkId;
    }

    songId(): Id<'Song'> | null {
        return this.data.songId;
    }

    kind(): PostKind | null {
        return this.data.kind;
    }

    postKey(): PostKey | null {
        return this.data.postKey;
    }

    usedOn(): Day | null {
        return this.data.usedOn;
    }

    createdAt(): Instant {
        return this.data.createdAt;
    }

    updatedAt(): Instant {
        return this.data.updatedAt;
    }

    isEmpty(): boolean {
        return this.data.songId === null && this.data.kind === null && this.data.postKey === null && this.data.usedOn === null;
    }

    tag(songId: Id<'Song'> | null, kind: PostKind | null, now: Instant): void {
        if (songId === this.data.songId && kind === this.data.kind) {
            return;
        }
        this.data = { ...this.data, songId, kind, updatedAt: now };
    }

    pickFor(key: PostKey, now: Instant): void {
        if (this.data.usedOn !== null) {
            throw new ClipAlreadyUsed(this.data.usedOn);
        }
        if (this.data.postKey?.equals(key) === true) {
            return;
        }
        this.data = { ...this.data, postKey: key, updatedAt: now };
    }

    unpick(now: Instant): void {
        if (this.data.postKey === null) {
            return;
        }
        this.data = { ...this.data, postKey: null, updatedAt: now };
    }

    markUsed(day: Day | null, pickedOn: Day | null, today: Day, now: Instant): void {
        if (pickedOn !== null) {
            throw new ClipPicked(pickedOn);
        }
        if (day !== null && (day.isAfter(today) || day.isBefore(today.plus(-CLIP_USED_BACK_DAYS)))) {
            throw new ClipDayOutOfRange();
        }
        if (day === null ? this.data.usedOn === null : this.data.usedOn?.equals(day) === true && this.data.postKey === null) {
            return;
        }
        this.data = { ...this.data, postKey: day === null ? this.data.postKey : null, usedOn: day, updatedAt: now };
    }
}
