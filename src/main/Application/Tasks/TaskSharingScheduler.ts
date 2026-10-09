import type { Day } from '../../Domain/Shared/Day';
import type { Instant } from '../../Domain/Shared/Instant';

export const PUBLISH_QUIET_MS = 2000;
export const JOURNAL_EVERY_MS = 30_000;

export class TaskSharingScheduler {
    private lastChange: Instant | null = null;
    private lastPublish: Instant | null = null;
    private lastJournal: Instant | null = null;
    private requested = false;
    private day: string | null = null;

    constructor(private readonly enabled: () => boolean) {}

    noteChange(now: Instant): void {
        this.lastChange = now;
    }

    request(): void {
        this.requested = true;
    }

    pending(): boolean {
        if (!this.enabled()) {
            return false;
        }
        return this.requested || (this.lastChange !== null && (this.lastPublish === null || this.lastPublish.isBefore(this.lastChange)));
    }

    publishDue(now: Instant): boolean {
        if (!this.pending()) {
            return false;
        }
        return this.requested || (this.lastChange !== null && now.epochMs() - this.lastChange.epochMs() >= PUBLISH_QUIET_MS);
    }

    published(now: Instant): void {
        this.lastPublish = now;
        this.requested = false;
    }

    journalDue(now: Instant): boolean {
        return this.enabled() && (this.lastJournal === null || now.epochMs() - this.lastJournal.epochMs() >= JOURNAL_EVERY_MS);
    }

    journalRead(now: Instant): void {
        this.lastJournal = now;
    }

    dayChanged(today: Day): boolean {
        const day = today.toString();
        if (this.day === day) {
            return false;
        }
        const first = this.day === null;
        this.day = day;
        if (!first) {
            this.request();
        }
        return !first;
    }
}
