import type { Language } from '../../../Preferences/Domain/Language';

export interface MenuControl {
    rebuild(language: Language): void;
    enableLinkFiles(enabled: boolean): void;
}
