import type { CatalogSnapshot } from './CatalogSnapshot';

export interface CatalogReader {
    snapshot(): CatalogSnapshot;
}
