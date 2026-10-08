import type { ReleaseCheckContext } from './ReleaseCheckContext';
import type { ReleaseWarning } from './ReleaseWarning';

export interface ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[];
}
