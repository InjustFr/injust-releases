import type { SheetTextLabels } from '../../Domain/Distribution/SheetText';
import type { Language } from '../../Domain/Preferences/Language';

export interface SheetLabels {
    labels(language: Language): SheetTextLabels;
    fileName(language: Language, releaseTitle: string): string;
}
