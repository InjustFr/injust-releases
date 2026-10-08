import type { FileKind } from '../Library/FileKind';
import type { FileType } from '../Library/FileType';
import type { LinkTarget } from '../Library/LinkTarget';
import type { Id } from '../Shared/Id';

export interface CoverCandidate {
    id(): Id<'FileLink'>;
    kind(): FileKind;
    target(): LinkTarget;
    fileType(): FileType;
}
