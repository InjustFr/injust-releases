import type { SavedPluginView } from '../../../../contract/views';
import { PluginUnavailable } from '../../Domain/Exception/PluginUnavailable';
import type { BackupStore } from '../../../Data/Application/BackupStore';
import type { ShowSessionHandler } from '../../../Preferences/Application/ShowSession/ShowSessionHandler';
import { TaskText, type CatalogueTitles } from '../CatalogueTitles';
import type { PluginArchive } from '../PluginArchive';

const ZIP = /\.zip$/iu;

export class SaveSuperProductivityPluginHandler {
    constructor(
        private readonly archive: PluginArchive,
        private readonly store: BackupStore,
        private readonly session: ShowSessionHandler,
        private readonly titles: CatalogueTitles,
    ) {}

    defaultName(): string {
        return this.titles.text(this.session.handle().language, TaskText.PluginFile);
    }

    ensureAvailable(): void {
        if (this.archive.bytes() === null) {
            throw new PluginUnavailable();
        }
    }

    handle(path: string): SavedPluginView {
        const bytes = this.archive.bytes();
        if (bytes === null) {
            throw new PluginUnavailable();
        }
        const file = this.store.writeFile(ZIP.test(path) ? path : `${path}.zip`, bytes);
        return { canceled: false, file };
    }
}
