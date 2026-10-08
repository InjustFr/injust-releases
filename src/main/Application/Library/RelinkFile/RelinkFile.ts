import type { Id } from '../../../Domain/Shared/Id';

export interface RelinkFile {
    readonly linkId: Id<'FileLink'>;
    readonly path: string;
}
