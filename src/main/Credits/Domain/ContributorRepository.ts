import type { Id } from '../../Shared/Domain/Id';
import type { Contributor } from './Contributor';

export interface ContributorRepository {
    get(id: Id<'Contributor'>): Contributor;
    all(): Contributor[];
    add(contributor: Contributor): void;
    save(contributor: Contributor): void;
    remove(contributor: Contributor): void;
    creditCount(id: Id<'Contributor'>): number;
    featuredCount(id: Id<'Contributor'>): number;
}
