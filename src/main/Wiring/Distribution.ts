import { SaveReleaseSheetHandler } from '../Distribution/Application/SaveReleaseSheet/SaveReleaseSheetHandler';
import { ShowReleaseSheetHandler } from '../Distribution/Application/ShowReleaseSheet/ShowReleaseSheetHandler';
import { CachedMediaHeaders } from '../Library/Infrastructure/Files/CachedMediaHeaders';
import { NodeMediaHeaders } from '../Library/Infrastructure/Files/NodeMediaHeaders';
import { saveReleaseSheetChannel } from '../Distribution/Presentation/Ipc/SaveReleaseSheetChannel';
import { showReleaseSheetChannel } from '../Distribution/Presentation/Ipc/ShowReleaseSheetChannel';
import { MessageSheetLabels } from '../Shared/Presentation/Window/i18n/MessageSheetLabels';
import type { ShowSessionHandler } from '../Preferences/Application/ShowSession/ShowSessionHandler';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import type { Native } from '../Shared/Presentation/Native/Native';
import type { Adapters } from './Adapters';

export function distributionHandlers(shared: Adapters, showSession: ShowSessionHandler) {
    const { today, backupStore, catalog, fileSystem, reader } = shared;
    const showReleaseSheet = new ShowReleaseSheetHandler(
        catalog,
        reader,
        new CachedMediaHeaders(new NodeMediaHeaders(), fileSystem),
        today,
    );
    return {
        showReleaseSheet,
        saveReleaseSheet: new SaveReleaseSheetHandler(showReleaseSheet, backupStore, showSession, new MessageSheetLabels()),
    };
}

export function distributionChannels(handlers: ReturnType<typeof distributionHandlers>, native: Native): AnyChannel[] {
    return [showReleaseSheetChannel(handlers.showReleaseSheet), saveReleaseSheetChannel(handlers.saveReleaseSheet, native.dialogs)];
}
