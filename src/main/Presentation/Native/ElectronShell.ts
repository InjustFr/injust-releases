import { shell } from 'electron';
import { OPENABLE_URL, type Shell } from './Shell';

export class ElectronShell implements Shell {
    open(path: string): Promise<string> {
        return shell.openPath(path);
    }

    reveal(path: string): void {
        shell.showItemInFolder(path);
    }

    async openUrl(url: string): Promise<void> {
        if (!OPENABLE_URL.test(url)) {
            throw new RangeError(`Refusing to open ${url}`);
        }
        await shell.openExternal(url);
    }
}
