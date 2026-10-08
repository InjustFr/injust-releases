import type { FileKind } from '../../../Domain/Library/FileKind';
import type { LinkTarget } from '../../../Domain/Library/LinkTarget';

export interface LinkFiles {
    readonly target: LinkTarget;
    readonly paths: readonly string[];
    readonly kind: FileKind | null;
}
