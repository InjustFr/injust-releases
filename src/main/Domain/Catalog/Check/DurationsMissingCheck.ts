import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export class DurationsMissingCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        const count = context.songs.filter((song) => song.traits().durationSeconds === null).length;
        return count === 0 ? [] : [ReleaseWarnings.info(WarningCode.DurationsMissing, { count })];
    }
}
