import type { Instant } from '../Domain/Shared/Instant';

export interface Clock {
    now(): Instant;
    zone(): string;
}
