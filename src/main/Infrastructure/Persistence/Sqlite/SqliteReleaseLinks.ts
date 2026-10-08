import type { ReleaseLinks } from '../../../Application/Catalog/ReleaseLinks';
import type { CoverCandidate } from '../../../Domain/Catalog/CoverCandidate';
import { FileTypes } from '../../../Domain/Library/FileType';
import { NotFound, NotFoundSubject } from '../../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../../Domain/Shared/Id';
import type { SqliteLinkPaths } from './SqliteLinkPaths';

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
