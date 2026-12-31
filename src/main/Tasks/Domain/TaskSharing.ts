import type { Instant } from '../../Shared/Domain/Instant';
import { InvalidMossyDewUrl } from './Exception/InvalidMossyDewUrl';
import { MossyDewTokenMissing } from './Exception/MossyDewTokenMissing';
import type { MossyDewUrl } from './MossyDewUrl';
import { TaskTarget } from './TaskTarget';

export const REFUSALS_KEPT = 20;
export const LAST_ERROR_MAX = 500;
export const EPOCH_MAX = 64;
export const SEALED_TOKEN_MAX = 4096;
export const MOSSYDEW_TOKEN_MAX = 1000;

export interface TaskRefusal {
    readonly epoch: string;
    readonly event: number;
    readonly at: string;
    readonly item: string;
    readonly title: string;
    readonly type: string;
    readonly params: Readonly<Record<string, string | number>>;
}

export interface TaskSharingData {
    readonly enabled: boolean;
    readonly instanceId: string;
    readonly feedSeq: number;
    readonly journalEpoch: string | null;
    readonly appliedThrough: number;
    readonly lastFeedAt: Instant | null;
    readonly lastSeenAt: Instant | null;
    readonly lastAppliedAt: Instant | null;
    readonly lastAppliedCount: number;
    readonly refusals: readonly TaskRefusal[];
    readonly lastError: string | null;
    readonly target: TaskTarget;
    readonly mossydewUrl: string | null;
    readonly mossydewToken: string | null;
    readonly mossydewCursor: string | null;
}

export class TaskSharing {
    private constructor(private data: TaskSharingData) {}

    static create(instanceId: string): TaskSharing {
        if (instanceId.length !== 26) {
            throw new RangeError(`Not an instance id: ${instanceId}`);
        }
        return new TaskSharing({
            enabled: false,
            instanceId,
            feedSeq: 0,
            journalEpoch: null,
            appliedThrough: 0,
            lastFeedAt: null,
            lastSeenAt: null,
            lastAppliedAt: null,
            lastAppliedCount: 0,
            refusals: [],
            lastError: null,
            target: TaskTarget.SuperProductivity,
            mossydewUrl: null,
            mossydewToken: null,
            mossydewCursor: null,
        });
    }

    static restore(data: TaskSharingData): TaskSharing {
        return new TaskSharing(data);
    }

    toState(): TaskSharingData {
        return this.data;
    }

    isEnabled(): boolean {
        return this.data.enabled;
    }

    instanceId(): string {
        return this.data.instanceId;
    }

    feedSeq(): number {
        return this.data.feedSeq;
    }

    journalEpoch(): string | null {
        return this.data.journalEpoch;
    }

    appliedThrough(): number {
        return this.data.appliedThrough;
    }

    refusals(): readonly TaskRefusal[] {
        return this.data.refusals;
    }

    lastError(): string | null {
        return this.data.lastError;
    }

    target(): TaskTarget {
        return this.data.target;
    }

    mossydew(): { readonly url: string; readonly token: string } | null {
        const { mossydewUrl: url, mossydewToken: token } = this.data;
        return url === null || token === null ? null : { url, token };
    }

    retarget(target: TaskTarget, url: MossyDewUrl | null, sealedToken: string | null): void {
        const mossydewUrl = url?.toString() ?? this.data.mossydewUrl;
        if (sealedToken !== null && (sealedToken.length === 0 || sealedToken.length > SEALED_TOKEN_MAX)) {
            throw new RangeError('Not a sealed token.');
        }
        const mossydewToken = sealedToken ?? this.data.mossydewToken;
        if (target === TaskTarget.MossyDew && mossydewUrl === null) {
            throw new InvalidMossyDewUrl();
        }
        if (target === TaskTarget.MossyDew && mossydewToken === null) {
            throw new MossyDewTokenMissing();
        }
        const moved = mossydewUrl !== this.data.mossydewUrl || sealedToken !== null;
        const mossydewCursor = moved ? null : this.data.mossydewCursor;
        this.data = { ...this.data, target, mossydewUrl, mossydewToken, mossydewCursor };
    }

    mossydewCursor(): string | null {
        return this.data.mossydewCursor;
    }

    readUpTo(cursor: string): void {
        this.data = { ...this.data, mossydewCursor: cursor };
    }

    synced(at: Instant): void {
        this.data = { ...this.data, lastFeedAt: at, lastSeenAt: at, lastError: null };
    }

    enable(): void {
        this.data = { ...this.data, enabled: true };
    }

    pause(): void {
        this.data = { ...this.data, enabled: false };
    }

    forgetMossyDewFailure(): void {
        if (this.data.target === TaskTarget.MossyDew) {
            this.data = { ...this.data, lastError: null };
        }
    }

    nextSeq(): number {
        return this.data.feedSeq + 1;
    }

    published(seq: number, at: Instant): void {
        this.data = { ...this.data, feedSeq: Math.max(this.data.feedSeq, seq), lastFeedAt: at, lastError: null };
    }

    failed(errorKey: string, at: Instant): void {
        this.data = { ...this.data, lastFeedAt: at, lastError: errorKey.slice(0, LAST_ERROR_MAX) };
    }

    seen(at: Instant): void {
        if (this.data.lastSeenAt === null || this.data.lastSeenAt.isBefore(at)) {
            this.data = { ...this.data, lastSeenAt: at };
        }
    }

    expects(epoch: string): number {
        return epoch === this.data.journalEpoch ? this.data.appliedThrough : 0;
    }

    applied(epoch: string, seq: number): void {
        if (epoch.length === 0 || epoch.length > EPOCH_MAX) {
            throw new RangeError(`Not a journal epoch: ${epoch}`);
        }
        this.data = { ...this.data, journalEpoch: epoch, appliedThrough: Math.max(this.expects(epoch), seq) };
    }

    refuse(refusal: TaskRefusal): void {
        this.data = { ...this.data, refusals: [...this.data.refusals, refusal].slice(-REFUSALS_KEPT) };
    }

    counted(count: number, at: Instant): void {
        if (count > 0) {
            this.data = { ...this.data, lastAppliedAt: at, lastAppliedCount: count };
        }
    }
}
