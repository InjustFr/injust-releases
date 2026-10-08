import type { Id } from '../../../Domain/Shared/Id';

export interface ShelveSong {
    readonly id: Id<'Song'>;
}
