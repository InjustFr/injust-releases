import type { SheetLabels } from '../../../Application/Distribution/SheetLabels';
import type { SheetFieldKey } from '../../../Domain/Distribution/SheetField';
import type { SheetHeading, SheetTextLabels } from '../../../Domain/Distribution/SheetText';
import type { Language } from '../../../Domain/Preferences/Language';
import { interpolate } from './MessageCatalogueTitles';
import { messagesFor } from './messages';

export class MessageSheetLabels implements SheetLabels {
    labels(language: Language): SheetTextLabels {
        const messages = messagesFor(language).sheetText;
        const fields: Readonly<Record<string, Readonly<Record<string, string>>>> = messages.field;
        return {
            title: (release: string) => interpolate(messages.title, { title: release }),
            heading: (heading: SheetHeading) => messages.heading[heading],
            track: (position: number, title: string) => interpolate(messages.track, { position, title }),
            work: (title: string) => interpolate(messages.work, { title }),
            field: (key: SheetFieldKey) => {
                const [group = '', name = ''] = key.split('.');
                return fields[group]?.[name] ?? key;
            },
            line: (label: string, value: string) => interpolate(messages.line, { label, value }),
            toFill: () => messages.toFill,
            declared: (title: string, day: string, iswc: string | null) =>
                interpolate(iswc === null ? messages.declared : messages.declaredIswc, { title, day, iswc: iswc ?? '' }),
        };
    }

    fileName(language: Language, releaseTitle: string): string {
        return interpolate(messagesFor(language).sheetText.fileName, { title: releaseTitle });
    }
}
