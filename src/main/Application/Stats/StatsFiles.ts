import type { Day } from '../../Domain/Shared/Day';
import { DomainException } from '../../Domain/Shared/Exception/DomainException';
import { TooManyStatsFiles } from '../../Domain/Stats/Exception/TooManyStatsFiles';
import { StatFile } from '../../Domain/Stats/StatFile';
import { STATS_FILES_MAX } from '../../Domain/Stats/StatLimits';
import type { EncodingNote } from '../../Domain/Stats/StatText';
import type { StatsFileReader } from './StatsFileReader';

export interface LoadedEntry {
    readonly path: string;
    readonly fileName: string;
    readonly entryName: string | null;
    readonly sha256: string;
    readonly encodingNote: EncodingNote | null;
    readonly file: StatFile | null;
    readonly refusal: DomainException | null;
}

const baseName = (path: string): string =>
    path
        .split('/')
        .filter((part) => part !== '')
        .at(-1) ?? path;

export const StatsFiles = {
    baseName,

    async load(reader: StatsFileReader, paths: readonly string[], today: Day): Promise<LoadedEntry[]> {
        if (paths.length > STATS_FILES_MAX) {
            throw new TooManyStatsFiles(STATS_FILES_MAX);
        }
        const loaded: LoadedEntry[] = [];
        for (const path of paths) {
            const fileName = baseName(path);
            try {
                const contents = await reader.read(path);
                for (const entry of contents.entries) {
                    const name = entry.name === null ? contents.name : baseName(entry.name);
                    const base = {
                        path,
                        fileName: contents.name,
                        entryName: entry.name,
                        sha256: entry.sha256,
                        encodingNote: entry.encodingNote,
                    };
                    if (entry.refusal !== null) {
                        loaded.push({ ...base, file: null, refusal: entry.refusal });
                        continue;
                    }
                    try {
                        loaded.push({ ...base, file: StatFile.parse(name, entry.text, today), refusal: null });
                    } catch (error) {
                        if (!(error instanceof DomainException)) {
                            throw error;
                        }
                        loaded.push({ ...base, file: null, refusal: error });
                    }
                }
            } catch (error) {
                if (!(error instanceof DomainException)) {
                    throw error;
                }
                loaded.push({ path, fileName, entryName: null, sha256: '', encodingNote: null, file: null, refusal: error });
            }
        }
        return loaded;
    },
};
