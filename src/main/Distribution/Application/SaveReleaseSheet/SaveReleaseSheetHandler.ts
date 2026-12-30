import type { SavedSheetView } from '../../../../contract/views';
import { SheetText } from '../../Domain/SheetText';
import type { Id } from '../../../Shared/Domain/Id';
import type { BackupStore } from '../../../Data/Application/BackupStore';
import type { ShowSessionHandler } from '../../../Preferences/Application/ShowSession/ShowSessionHandler';
import type { SheetLabels } from '../SheetLabels';
import type { ShowReleaseSheetHandler } from '../ShowReleaseSheet/ShowReleaseSheetHandler';

const TEXT = /\.txt$/iu;
const UNSAFE = /[/\\:*?"<>|\p{Cc}]+/gu;

export class SaveReleaseSheetHandler {
    constructor(
        private readonly show: ShowReleaseSheetHandler,
        private readonly store: BackupStore,
        private readonly session: ShowSessionHandler,
        private readonly labels: SheetLabels,
    ) {}

    async defaultName(releaseId: Id<'Release'>): Promise<string> {
        const sheet = await this.show.sheet(releaseId);
        const title = sheet.release.title().replace(UNSAFE, ' ').replace(/\s+/gu, ' ').trim();
        return this.labels.fileName(this.session.handle().language, title);
    }

    async handle(releaseId: Id<'Release'>, path: string): Promise<SavedSheetView> {
        const sheet = await this.show.sheet(releaseId);
        const text = SheetText.of(sheet, this.labels.labels(this.session.handle().language));
        const file = this.store.writeFile(TEXT.test(path) ? path : `${path}.txt`, text);
        return { canceled: false, file };
    }
}
