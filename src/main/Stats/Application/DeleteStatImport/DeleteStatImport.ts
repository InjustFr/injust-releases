import type { Id } from '../../../Shared/Domain/Id';

export interface DeleteStatImport {
    readonly importIds: readonly Id<'StatImport'>[];
}
