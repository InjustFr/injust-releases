import type { FileKind } from '../../Library/Domain/FileKind';
import type { LinkTarget } from '../../Library/Domain/LinkTarget';
import type { Id } from '../../Shared/Domain/Id';

export interface MasterCandidate {
    id(): Id<'FileLink'>;
    kind(): FileKind;
    target(): LinkTarget;
}
