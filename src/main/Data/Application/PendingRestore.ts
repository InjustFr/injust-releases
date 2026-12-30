import type { Instant } from '../../Shared/Domain/Instant';

export interface PendingRestore {
    request(path: string, now: Instant): void;
}
