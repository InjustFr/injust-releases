import { stat } from 'node:fs/promises';
import type { MissingLinks } from '../../Application/Library/MissingLinks';
import type { Id } from '../../Domain/Shared/Id';
import type { SqliteLinkPaths } from '../Persistence/Sqlite/SqliteLinkPaths';

async function readable(path: string): Promise<boolean> {
    try {
        await stat(path);
        return true;
    } catch {
        return false;
    }
}

export class StatMissingLinks implements MissingLinks {
    constructor(private readonly paths: SqliteLinkPaths) {}

    async among(linkIds: readonly Id<'FileLink'>[]): Promise<ReadonlySet<Id<'FileLink'>>> {
        const links = this.paths.among(linkIds);
        const found = await Promise.all(links.map(async (link) => ({ id: link.id, exists: await readable(link.path) })));
        return new Set(found.filter((link) => !link.exists).map((link) => link.id));
    }
}
