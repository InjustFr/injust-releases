import type { Language } from '../../Domain/Preferences/Language';

export interface MenuControl {
    rebuild(language: Language): void;
    enableLinkFiles(enabled: boolean): void;
}
