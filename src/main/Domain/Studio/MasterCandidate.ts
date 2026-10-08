import type { FileKind } from '../Library/FileKind';
import type { LinkTarget } from '../Library/LinkTarget';
import type { Id } from '../Shared/Id';

export interface MasterCandidate {
    id(): Id<'FileLink'>;
    kind(): FileKind;
    target(): LinkTarget;
}
