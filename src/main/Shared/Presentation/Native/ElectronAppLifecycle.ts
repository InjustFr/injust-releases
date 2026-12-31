import { app } from 'electron';
import type { AppLifecycle } from './AppLifecycle';

export const RELAUNCH_DELAY_MS = 100;

export class ElectronAppLifecycle implements AppLifecycle {
    constructor(private readonly e2e: boolean) {}

    relaunch(): void {
        setTimeout(() => {
            if (!this.e2e) {
                app.relaunch();
            }
            app.exit(0);
        }, RELAUNCH_DELAY_MS);
    }
}
