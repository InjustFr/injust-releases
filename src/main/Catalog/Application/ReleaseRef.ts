import type { ReleaseRefView } from '../../../contract/views';
import type { Release } from '../Domain/Release';
import type { Day } from '../../Shared/Domain/Day';

export function releaseRef(release: Release, today: Day): ReleaseRefView {
    return {
        id: release.id(),
        title: release.title(),
        type: release.type(),
        tone: release.tone(),
        releaseOn: release.releaseOn()?.toString() ?? null,
        out: release.isOut(today),
    };
}
