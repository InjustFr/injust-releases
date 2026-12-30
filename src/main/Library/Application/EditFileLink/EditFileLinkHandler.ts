import type { FileLinkView } from '../../../../contract/views';
import type { FileLinkRepository } from '../../Domain/FileLinkRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { FileLinkPresenter } from '../FileLinkPresenter';
import type { LinkChoices } from '../LinkChoices';
import type { EditFileLink } from './EditFileLink';

export class EditFileLinkHandler {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly choices: LinkChoices,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly presenter: FileLinkPresenter,
    ) {}

    handle(command: EditFileLink): Promise<FileLinkView> {
        const now = this.today.now();
        const link = this.transaction.run(() => {
            const edited = this.links.get(command.linkId);
            edited.relabel(command.label);
            edited.reclassify(command.kind);
            edited.numbered(command.version);
            this.links.save(edited);
            this.choices.recheck(edited, now);
            return edited;
        });
        return this.presenter.view(link);
    }
}
