import type { SongLinks } from '../../../Application/Studio/SongLinks';
import { NotFound, NotFoundSubject } from '../../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../../Domain/Shared/Id';
import type { MasterCandidate } from '../../../Domain/Studio/MasterCandidate';
import type { SqliteLinkPaths } from './SqliteLinkPaths';

export class SqliteSongLinks implements SongLinks {
    constructor(private readonly paths: SqliteLinkPaths) {}

    get(linkId: Id<'FileLink'>): MasterCandidate {
        const facts = this.paths.get(linkId);
        if (facts === null) {
            throw new NotFound(NotFoundSubject.File, linkId);
        }
        return { id: () => facts.id, kind: () => facts.kind, target: () => facts.target };
    }
}
