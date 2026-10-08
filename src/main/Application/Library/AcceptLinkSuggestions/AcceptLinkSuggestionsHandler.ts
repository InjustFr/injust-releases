import type { LinkReportView } from '../../../../contract/views';
import type { LinkWriter } from '../LinkWriter';
import type { AcceptLinkSuggestions } from './AcceptLinkSuggestions';

export class AcceptLinkSuggestionsHandler {
    constructor(private readonly writer: LinkWriter) {}

    async handle(command: AcceptLinkSuggestions): Promise<LinkReportView> {
        const outcome = await this.writer.link(
            command.items.map((item) => ({ path: item.path, target: item.target, kind: item.kind, version: item.version })),
        );
        return { linked: await this.writer.views(outcome.links), skipped: outcome.skipped };
    }
}
