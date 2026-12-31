import type { PostKey } from '../../Domain/PostKey';
import type { Day } from '../../../Shared/Domain/Day';

export interface MarkShoot {
    readonly day: Day;
    readonly keys: readonly PostKey[];
}
