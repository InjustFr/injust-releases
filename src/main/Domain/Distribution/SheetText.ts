import type { ReleaseSheet } from './ReleaseSheet';
import { SheetFieldState, type SheetField, type SheetFieldKey } from './SheetField';

export const SheetHeading = {
    DistroKid: 'distrokid',
    Release: 'release',
    Tracks: 'tracks',
    Sacem: 'sacem',
    Declared: 'declared',
    NothingToDeclare: 'nothingToDeclare',
} as const;
export type SheetHeading = (typeof SheetHeading)[keyof typeof SheetHeading];

export interface SheetTextLabels {
    title(release: string): string;
    heading(heading: SheetHeading): string;
    track(position: number, title: string): string;
    work(title: string): string;
    field(key: SheetFieldKey): string;
    line(label: string, value: string): string;
    toFill(): string;
    declared(title: string, day: string, iswc: string | null): string;
}

const NOTHING = '—';

const valueOf = (field: SheetField, labels: SheetTextLabels): string => {
    if (field.copy !== null) {
        return field.copy.split('\n').join('\n    ');
    }
    return field.state === SheetFieldState.Missing ? labels.toFill() : NOTHING;
};

const lines = (fields: readonly SheetField[], labels: SheetTextLabels): string[] =>
    fields.map((field) => labels.line(labels.field(field.key), valueOf(field, labels)));

export const SheetText = {
    of(sheet: ReleaseSheet, labels: SheetTextLabels): string {
        const out: string[] = [labels.title(sheet.release.title()), '', labels.heading(SheetHeading.DistroKid), ''];
        out.push(labels.heading(SheetHeading.Release), ...lines(sheet.releaseFields, labels), '');
        out.push(labels.heading(SheetHeading.Tracks));
        for (const track of sheet.tracks) {
            out.push('', labels.track(track.position, track.song.title()), ...lines(track.fields, labels));
        }
        out.push('', labels.heading(SheetHeading.Sacem));
        if (sheet.works.length === 0) {
            out.push('', labels.heading(SheetHeading.NothingToDeclare));
        }
        for (const work of sheet.works) {
            out.push('', labels.work(work.song.title()), ...lines(work.fields, labels));
        }
        if (sheet.declared.length > 0) {
            out.push('', labels.heading(SheetHeading.Declared));
            for (const declared of sheet.declared) {
                out.push(
                    labels.declared(declared.song.title(), declared.on.toString(), declared.song.metadata().iswc()?.display() ?? null),
                );
            }
        }
        return `${out.join('\n')}\n`;
    },
};
