import type { ReleaseLinks } from '../../../Application/ReleaseLinks';
import type { CoverCandidate } from '../../../Domain/CoverCandidate';
import { FileTypes } from '../../../../Library/Domain/FileType';
import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import type { SqliteLinkPaths } from '../../../../Library/Infrastructure/Persistence/Sqlite/SqliteLinkPaths';

export class SqliteReleaseLinks implements ReleaseLinks {
    constructor(private readonly paths: SqliteLinkPaths) {}

    get(linkId: Id<'FileLink'>): CoverCandidate {
        const facts = this.paths.get(linkId);
        if (facts === null) {
            throw new NotFound(NotFoundSubject.File, linkId);
        }
        const fileType = FileTypes.of(facts.path, facts.isDirectory).type;
        return { id: () => facts.id, kind: () => facts.kind, target: () => facts.target, fileType: () => fileType };
    }
}
