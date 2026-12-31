import type { LinkReportView } from '../../../../contract/views';
import type { LinkTargets } from '../LinkTargets';
import type { LinkWriter } from '../LinkWriter';
import type { LinkFiles } from './LinkFiles';

export class LinkFilesHandler {
    constructor(
        private readonly targets: LinkTargets,
        private readonly writer: LinkWriter,
    ) {}

    async handle(command: LinkFiles): Promise<LinkReportView> {
        this.targets.ensureExists(command.target);
        const paths = [...new Set(command.paths)];
        const outcome = await this.writer.link(
            paths.map((path) => ({ path, target: command.target, kind: command.kind, version: 'parse' })),
        );
        return { linked: await this.writer.views(outcome.links), skipped: outcome.skipped };
    }
}
