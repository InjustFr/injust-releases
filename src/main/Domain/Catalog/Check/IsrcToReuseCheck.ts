import type { Day } from '../../Shared/Day';
import type { Id } from '../../Shared/Id';
import type { Release } from '../Release';
import { ReleaseOrder } from '../ReleaseOrder';
import { ReleaseTypes } from '../ReleaseType';
import type { ReleaseCheck } from './ReleaseCheck';
import type { ReleaseCheckContext } from './ReleaseCheckContext';
import { ReleaseWarnings, WarningCode, type ReleaseWarning } from './ReleaseWarning';

export class IsrcToReuseCheck implements ReleaseCheck {
    static singleOut(release: Release, others: readonly Release[], today: Day, songId: Id<'Song'>): Release | null {
        if (!ReleaseTypes.canHaveSingles(release.type())) {
            return null;
        }
        return (
            ReleaseOrder.scheduled(others).find(
                (other) => other.isSingle() && other.id() !== release.id() && other.isOut(today) && other.hasSong(songId),
            ) ?? null
        );
    }

    warnings(context: ReleaseCheckContext): ReleaseWarning[] {
        return context.songs.flatMap((song) => {
            const single = IsrcToReuseCheck.singleOut(context.release, context.others, context.today, song.id());
            if (song.isrc() !== null || single === null) {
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
