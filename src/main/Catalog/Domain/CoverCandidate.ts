import type { FileKind } from '../../Library/Domain/FileKind';
import type { FileType } from '../../Library/Domain/FileType';
import type { LinkTarget } from '../../Library/Domain/LinkTarget';
import type { Id } from '../../Shared/Domain/Id';

export interface CoverCandidate {
    id(): Id<'FileLink'>;
    kind(): FileKind;
    target(): LinkTarget;
    fileType(): FileType;
}
