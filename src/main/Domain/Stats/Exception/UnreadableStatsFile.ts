import { InvalidStatsFile } from './InvalidStatsFile';

export const UnreadableReason = {
    Empty: 'empty',
    NoHeader: 'no_header',
    DamagedZip: 'damaged_zip',
    EncryptedZip: 'encrypted_zip',
    Compression: 'compression',
    LongName: 'long_name',
    Malformed: 'malformed',
    Missing: 'missing',
} as const;
export type UnreadableReason = (typeof UnreadableReason)[keyof typeof UnreadableReason];

export class UnreadableStatsFile extends InvalidStatsFile {
    constructor(
        name: string,
        readonly reason: UnreadableReason,
    ) {
        super(`stats.unreadable.${reason}`, { name });
    }
}
