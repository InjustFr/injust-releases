import { DurationsMissingCheck } from './DurationsMissingCheck';
import { FinalMasterMissingCheck } from './FinalMasterMissingCheck';
import { IsrcToReuseCheck } from './IsrcToReuseCheck';
import { NoTracksCheck } from './NoTracksCheck';
import { NotFridayCheck } from './NotFridayCheck';
import { OpenStagesAfterReleaseCheck } from './OpenStagesAfterReleaseCheck';
import { PitchWindowClosedCheck } from './PitchWindowClosedCheck';
import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleasesTooCloseCheck } from './ReleasesTooCloseCheck';
import type { ReleaseWarning } from './ReleaseWarning';
import { SingleAfterSlotCheck } from './SingleAfterSlotCheck';
import { SingleTooCloseCheck } from './SingleTooCloseCheck';
import { TypeMismatchCheck } from './TypeMismatchCheck';
import { UploadTooLateCheck } from './UploadTooLateCheck';

export class ReleaseChecks {
    constructor(readonly checks: readonly ReleaseCheck[]) {}

    static standard(): ReleaseChecks {
        return new ReleaseChecks([
            new NotFridayCheck(),
            new TypeMismatchCheck(),
            new DurationsMissingCheck(),
            new NoTracksCheck(),
            new SingleTooCloseCheck(),
            new ReleasesTooCloseCheck(),
            new SingleAfterSlotCheck(),
            new FinalMasterMissingCheck(),
            new OpenStagesAfterReleaseCheck(),
            new IsrcToReuseCheck(),
            new PitchWindowClosedCheck(),
            new UploadTooLateCheck(),
        ]);
    }

    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        return this.checks.flatMap((check) => check.warnings(context));
    }
}
