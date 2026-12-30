import { shell, type BrowserWindow } from 'electron';
import { OPENABLE_URL, type Shell } from './Shell';

export class ElectronShell implements Shell {
    constructor(private readonly window: () => BrowserWindow | null) {}

    open(path: string): Promise<string> {
        return shell.openPath(path);
    }

    reveal(path: string): void {
        shell.showItemInFolder(path);
    }

    quickLook(path: string): void {
        this.window()?.previewFile(path);
    }

    async openUrl(url: string): Promise<void> {
        if (!OPENABLE_URL.test(url)) {
            throw new RangeError(`Refusing to open ${url}`);
        }
        await shell.openExternal(url);
    }
}
