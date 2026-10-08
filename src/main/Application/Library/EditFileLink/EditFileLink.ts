import type { FileKind } from '../../../Domain/Library/FileKind';
import type { Id } from '../../../Domain/Shared/Id';

export interface EditFileLink {
    readonly linkId: Id<'FileLink'>;
    readonly label: string | null;
    readonly kind: FileKind;
    readonly version: number | null;
}
