import type { Id } from '../../../Shared/Domain/Id';

export interface RelinkFile {
    readonly linkId: Id<'FileLink'>;
    readonly path: string;
}
