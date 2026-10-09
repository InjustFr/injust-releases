import type { Id } from '../../../Domain/Shared/Id';

export interface DeleteStatImport {
    readonly importIds: readonly Id<'StatImport'>[];
}
