import type { Id } from '../../Shared/Domain/Id';
import type { Series } from './Series';

export interface SeriesRepository {
    get(id: Id<'Series'>): Series;
    all(): Series[];
    add(series: Series): void;
    save(series: Series): void;
    delete(id: Id<'Series'>): void;
    nameTaken(name: string, exceptId: Id<'Series'> | null): boolean;
}
