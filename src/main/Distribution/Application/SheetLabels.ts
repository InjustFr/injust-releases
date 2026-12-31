import type { SheetTextLabels } from '../Domain/SheetText';
import type { Language } from '../../Preferences/Domain/Language';

export interface SheetLabels {
    labels(language: Language): SheetTextLabels;
    fileName(language: Language, releaseTitle: string): string;
}
