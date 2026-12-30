import type { SongLinks } from '../../../Application/SongLinks';
import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import type { MasterCandidate } from '../../../Domain/MasterCandidate';
import type { SqliteLinkPaths } from '../../../../Library/Infrastructure/Persistence/Sqlite/SqliteLinkPaths';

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
