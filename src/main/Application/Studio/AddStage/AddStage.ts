import type { Id } from '../../../Domain/Shared/Id';

export interface AddStage {
    readonly songId: Id<'Song'>;
    readonly title: string;
    readonly position: number | null;
}
