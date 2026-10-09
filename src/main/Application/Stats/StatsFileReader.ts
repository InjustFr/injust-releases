import type { DomainException } from '../../Domain/Shared/Exception/DomainException';
import type { EncodingNote } from '../../Domain/Stats/StatText';

export interface StatsFileEntry {
    readonly name: string | null;
    readonly sha256: string;
    readonly text: string;
    readonly encodingNote: EncodingNote | null;
    readonly refusal: DomainException | null;
}

export interface StatsFileContents {
    readonly name: string;
    readonly bytes: number;
    readonly entries: readonly StatsFileEntry[];
}

export interface StatsFileReader {
    read(path: string, bytesMax: number): Promise<StatsFileContents>;
}
