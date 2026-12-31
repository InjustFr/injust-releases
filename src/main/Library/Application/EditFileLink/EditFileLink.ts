import type { FileKind } from '../../Domain/FileKind';
import type { Id } from '../../../Shared/Domain/Id';

export interface EditFileLink {
    readonly linkId: Id<'FileLink'>;
    readonly label: string | null;
    readonly kind: FileKind;
    readonly version: number | null;
}
