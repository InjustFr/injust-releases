import type { FileKind } from '../../Domain/FileKind';
import type { LinkTarget } from '../../Domain/LinkTarget';

export interface LinkFiles {
    readonly target: LinkTarget;
    readonly paths: readonly string[];
    readonly kind: FileKind | null;
}
