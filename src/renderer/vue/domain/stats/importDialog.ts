import type { StatsImportFileRequest } from '../../../../contract/channels';
import type { DayString, StatPeriod, StatsImportPreviewFileView } from '../../../../contract/views';

export interface ImportChoice {
    asOf: DayString;
    period: StatPeriod | null;
    songId: string | null;
}

export const isImportable = (file: StatsImportPreviewFileView): boolean =>
    file.refusal === null && file.format !== null && file.alreadyImportedOn === null;

export const fileKey = (file: Pick<StatsImportPreviewFileView, 'path' | 'entry'>): string => `${file.path}\u0000${file.entry ?? ''}`;

export function initialChoices(files: readonly StatsImportPreviewFileView[]): Map<string, ImportChoice> {
    return new Map(
        files.filter(isImportable).map((file) => [fileKey(file), { asOf: file.asOf, period: file.period, songId: file.songGuess }]),
    );
}

export function importRequests(
    files: readonly StatsImportPreviewFileView[],
    choices: ReadonlyMap<string, ImportChoice>,
): StatsImportFileRequest[] {
    return files.filter(isImportable).flatMap((file) => {
        const choice = choices.get(fileKey(file));
        if (choice === undefined) {
            return [];
        }
        return [
            { path: file.path, entry: file.entry, asOf: choice.asOf, period: choice.period, songId: file.needsSong ? choice.songId : null },
        ];
    });
}

export function missingSong(files: readonly StatsImportPreviewFileView[], choices: ReadonlyMap<string, ImportChoice>): boolean {
    return files.some((file) => isImportable(file) && file.needsSong && (choices.get(fileKey(file))?.songId ?? null) === null);
}

export const westernCount = (files: readonly StatsImportPreviewFileView[]): number =>
    files.filter((file) => file.encodingNote === 'western').length;
