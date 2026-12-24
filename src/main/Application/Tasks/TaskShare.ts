import type { InvalidTaskSharing } from '../../Domain/Tasks/Exception/InvalidTaskSharing';

export interface TaskShare {
    readonly error: InvalidTaskSharing | null;
    readonly applied: number;
    readonly refused: number;
}
