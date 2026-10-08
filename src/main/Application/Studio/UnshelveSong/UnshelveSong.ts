import type { Id } from '../../../Domain/Shared/Id';

export interface UnshelveSong {
    readonly id: Id<'Song'>;
}
