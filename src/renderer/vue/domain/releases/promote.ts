import type { ReleaseDetailView, ReleaseType } from '../../../../contract/views';
import { daysBetween } from '../dates/days';

export type PromoteHint =
    | { key: 'release.promote.hintLead'; parent: string; weeks: number; parentType: ReleaseType }
    | { key: 'release.promote.hintSecond'; parent: string }
    | { key: 'release.promote.hintFallback'; parent: string }
    | { key: 'release.promote.hintNone'; parent: string };

export type PromoteSource = Pick<ReleaseDetailView, 'title' | 'type' | 'releaseOn' | 'nextSingleDate' | 'nextSingleSlot'>;

export function promoteHint(release: PromoteSource): PromoteHint {
    const parent = release.title;
    if (release.nextSingleDate === null) {
        return { key: 'release.promote.hintNone', parent };
    }
    if (release.nextSingleSlot === 1 && release.releaseOn !== null) {
        const days = daysBetween(release.nextSingleDate, release.releaseOn);
        return { key: 'release.promote.hintLead', parent, weeks: Math.round(days / 7), parentType: release.type };
    }
    if (release.nextSingleSlot !== null) {
        return { key: 'release.promote.hintSecond', parent };
    }
    return { key: 'release.promote.hintFallback', parent };
}
