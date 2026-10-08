import type { AppearanceControl } from './AppearanceControl';
import type { AppLifecycle } from './AppLifecycle';
import type { Dialogs } from './Dialogs';
import type { MenuControl } from './MenuControl';
import type { Shell } from './Shell';

export interface Native {
    dialogs: Dialogs;
    shell: Shell;
    lifecycle: AppLifecycle;
    appearance: AppearanceControl;
    menu: MenuControl;
}
