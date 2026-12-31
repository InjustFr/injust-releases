import type { Instant } from '../Domain/Instant';

export interface Clock {
    now(): Instant;
    zone(): string;
}
