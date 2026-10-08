import type { Instant } from '../../Domain/Shared/Instant';

export interface PendingRestore {
    request(path: string, now: Instant): void;
}
