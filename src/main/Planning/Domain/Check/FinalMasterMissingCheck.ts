import { WorkStatus } from '../../../Shared/Domain/WorkStatus';
import { StageKey } from '../../../Studio/Domain/StageKey';
import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export class FinalMasterMissingCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        return context.songs.flatMap((song) => {
            const finalMaster = song.finalMasterLinkId();
            if (finalMaster !== null) {
                return context.missingLinks.has(finalMaster)
                    ? [ReleaseWarnings.warning(WarningCode.FinalMasterNotFound, { song: song.title(), songId: song.id() })]
                    : [];
            }
            return song.stage(StageKey.Mastering)?.status() === WorkStatus.Done
                ? [ReleaseWarnings.warning(WarningCode.FinalMasterMissing, { song: song.title(), songId: song.id() })]
                : [];
        });
    }
}
