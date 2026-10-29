import type { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Day } from '../../../Domain/Shared/Day';

export interface MarkShoot {
    readonly day: Day;
    readonly keys: readonly PostKey[];
}
