import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export class OpenStagesAfterReleaseCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        if (!context.release.isOut(context.today)) {
            return [];
        }
        const count = context.songs.filter((song) => song.stages().some((stage) => stage.isOpen())).length;
        return count === 0 ? [] : [ReleaseWarnings.info(WarningCode.OpenStagesAfterRelease, { count })];
    }
}
