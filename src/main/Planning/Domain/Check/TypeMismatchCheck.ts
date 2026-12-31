import { ReleaseTypeClassifier } from '../../../Catalog/Domain/ReleaseTypeClassifier';
import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export class TypeMismatchCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        const durations = context.songs.map((song) => song.traits().durationSeconds);
        const fit = ReleaseTypeClassifier.acceptable(durations);
        const expected = fit.types[0];
        if (expected === undefined || fit.types.includes(context.release.type())) {
            return [];
        }
        return [
            ReleaseWarnings.warning(WarningCode.TypeMismatch, {
                expected,
                count: durations.length,
                minutes: Math.floor(ReleaseTypeClassifier.totalSeconds(durations) / 60),
            }),
        ];
    }
}
