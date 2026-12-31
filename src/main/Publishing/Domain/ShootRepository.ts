import type { Id } from '../../Shared/Domain/Id';
import type { Shoot } from './Shoot';

export interface ShootRepository {
    get(id: Id<'Shoot'>): Shoot;
    add(shoot: Shoot): void;
    removeUnused(): void;
    all(): Shoot[];
}
