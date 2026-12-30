import { nativeTheme, type BrowserWindow } from 'electron';
import type { Appearance } from '../../../Preferences/Domain/Appearance';
import type { AppearanceControl } from './AppearanceControl';

export const WINDOW_BACKGROUND = { light: '#f4f4f1', dark: '#000000' } as const;

export class ElectronAppearance implements AppearanceControl {
    constructor(private readonly window: () => BrowserWindow | null) {
        nativeTheme.on('updated', () => {
            this.paint();
        });
    }

    apply(appearance: Appearance): void {
        nativeTheme.themeSource = appearance;
        this.paint();
    }

    background(): string {
        return nativeTheme.shouldUseDarkColors ? WINDOW_BACKGROUND.dark : WINDOW_BACKGROUND.light;
    }

    private paint(): void {
        const window = this.window();
        if (window !== null && !window.isDestroyed()) {
            window.setBackgroundColor(this.background());
        }
    }
}
