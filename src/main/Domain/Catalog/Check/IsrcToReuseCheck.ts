import { ReleaseOrder } from '../ReleaseOrder';
import { ReleaseTypes } from '../ReleaseType';
import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export class IsrcToReuseCheck implements ReleaseCheck {
    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        if (!ReleaseTypes.canHaveSingles(context.release.type())) {
            return [];
        }
        const outSingles = ReleaseOrder.scheduled(context.others).filter(
            (other) => other.isSingle() && other.id() !== context.release.id() && other.isOut(context.today),
        );
        return context.songs.flatMap((song) => {
            const single = outSingles.find((candidate) => candidate.hasSong(song.id()));
            if (song.isrc() !== null || single === undefined) {
                return [];
            }
            return [
                ReleaseWarnings.warning(WarningCode.IsrcToReuse, {
                    song: song.title(),
                    songId: song.id(),
                    single: single.title(),
                    singleId: single.id(),
                }),
            ];
        });
    }
}
