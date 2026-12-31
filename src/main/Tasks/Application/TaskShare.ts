import type { InvalidTaskSharing } from '../Domain/Exception/InvalidTaskSharing';

export interface TaskShare {
    readonly error: InvalidTaskSharing | null;
    readonly applied: number;
    readonly refused: number;
}
