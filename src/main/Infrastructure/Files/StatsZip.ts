import { crc32, inflateRawSync } from 'node:zlib';
import type { DomainException } from '../../Domain/Shared/Exception/DomainException';
import { StatsFileNotImported } from '../../Domain/Stats/Exception/StatsFileNotImported';
import { StatsFileTooLarge } from '../../Domain/Stats/Exception/StatsFileTooLarge';
import { UnreadableReason, UnreadableStatsFile } from '../../Domain/Stats/Exception/UnreadableStatsFile';
import { RefusedStatFile } from '../../Domain/Stats/StatFormat';
import { STATS_ENTRY_NAME_MAX, STATS_FILE_BYTES_MAX, STATS_ZIP_BYTES_MAX, STATS_ZIP_ENTRIES_MAX } from '../../Domain/Stats/StatLimits';

const END = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
const END_SIZE = 22;
const COMMENT_MAX = 0xffff;
const STORED = 0;
const DEFLATE = 8;
const UTF8_NAMES = 0x0800;

export type ZipEntry =
    | { readonly name: string; readonly bytes: Buffer; readonly refusal: null }
    | { readonly name: string; readonly bytes: null; readonly refusal: DomainException };

interface CentralEntry {
    readonly name: string;
    readonly flags: number;
    readonly method: number;
    readonly crc: number;
    readonly compressed: number;
    readonly size: number;
    readonly offset: number;
}

const isTable = (name: string): boolean => {
    const base = name.split('/').at(-1) ?? '';
    return !name.endsWith('/') && !name.startsWith('__MACOSX/') && !base.startsWith('.') && /\.(csv|txt)$/iu.test(base);
};

export const StatsZip = {
    isZip(bytes: Buffer): boolean {
        return bytes.length >= 4 && (bytes.readUInt32LE(0) === LOCAL || bytes.readUInt32LE(0) === END);
    },

    entries(fileName: string, bytes: Buffer, bytesMax: number = STATS_ZIP_BYTES_MAX): ZipEntry[] {
        const damaged = (): UnreadableStatsFile => new UnreadableStatsFile(fileName, UnreadableReason.DamagedZip);
        let end = -1;
        for (let at = bytes.length - END_SIZE; at >= Math.max(0, bytes.length - END_SIZE - COMMENT_MAX); at -= 1) {
            if (bytes.readUInt32LE(at) === END) {
                end = at;
                break;
            }
        }
        if (end === -1) {
            throw damaged();
        }
        const count = bytes.readUInt16LE(end + 10);
        const directoryOffset = bytes.readUInt32LE(end + 16);
        if (count === 0xffff || directoryOffset === 0xffffffff) {
            throw new UnreadableStatsFile(fileName, UnreadableReason.Compression);
        }
        if (count > STATS_ZIP_ENTRIES_MAX) {
            throw new StatsFileTooLarge(fileName);
        }
        const central: CentralEntry[] = [];
        let at = directoryOffset;
        for (let index = 0; index < count; index += 1) {
            if (at + 46 > bytes.length || bytes.readUInt32LE(at) !== CENTRAL) {
                throw damaged();
            }
            const flags = bytes.readUInt16LE(at + 8);
            const nameLength = bytes.readUInt16LE(at + 28);
            const extraLength = bytes.readUInt16LE(at + 30);
            const commentLength = bytes.readUInt16LE(at + 32);
            const rawName = bytes.subarray(at + 46, at + 46 + nameLength);
            central.push({
                name: (flags & UTF8_NAMES) !== 0 ? rawName.toString('utf8') : rawName.toString('latin1'),
                flags,
                method: bytes.readUInt16LE(at + 10),
                crc: bytes.readUInt32LE(at + 16),
                compressed: bytes.readUInt32LE(at + 20),
                size: bytes.readUInt32LE(at + 24),
                offset: bytes.readUInt32LE(at + 42),
            });
            at += 46 + nameLength + extraLength + commentLength;
        }
        const names = central.map((entry) => entry.name);
        if (names.includes('[Content_Types].xml') && names.some((name) => name.startsWith('xl/'))) {
            throw new StatsFileNotImported(RefusedStatFile.Xlsx);
        }
        const tables = central.filter((entry) => isTable(entry.name));
        if (tables.length === 0) {
            if (names.some((name) => /\.xlsx$/iu.test(name))) {
                throw new StatsFileNotImported(RefusedStatFile.Xlsx);
            }
            throw new UnreadableStatsFile(fileName, UnreadableReason.Empty);
        }
        if (
            tables.some((entry) => entry.size > STATS_FILE_BYTES_MAX) ||
            tables.reduce((total, entry) => total + entry.size, 0) > Math.min(STATS_ZIP_BYTES_MAX, bytesMax)
        ) {
            throw new StatsFileTooLarge(fileName);
        }
        return tables.map((entry): ZipEntry => {
            try {
                return { name: entry.name, bytes: StatsZip.unpack(fileName, entry, bytes), refusal: null };
            } catch (error) {
                if (error instanceof UnreadableStatsFile) {
                    return { name: entry.name, bytes: null, refusal: error };
                }
                throw error;
            }
        });
    },

    unpack(fileName: string, entry: CentralEntry, bytes: Buffer): Buffer {
        const damaged = (): UnreadableStatsFile => new UnreadableStatsFile(fileName, UnreadableReason.DamagedZip);
        if (Array.from(entry.name).length > STATS_ENTRY_NAME_MAX) {
            throw new UnreadableStatsFile(fileName, UnreadableReason.LongName);
        }
        if ((entry.flags & 1) !== 0) {
            throw new UnreadableStatsFile(fileName, UnreadableReason.EncryptedZip);
        }
        if (entry.method !== STORED && entry.method !== DEFLATE) {
            throw new UnreadableStatsFile(fileName, UnreadableReason.Compression);
        }
        if (entry.offset + 30 > bytes.length || bytes.readUInt32LE(entry.offset) !== LOCAL) {
            throw damaged();
        }
        const start = entry.offset + 30 + bytes.readUInt16LE(entry.offset + 26) + bytes.readUInt16LE(entry.offset + 28);
        if (start + entry.compressed > bytes.length) {
            throw damaged();
        }
        const packed = bytes.subarray(start, start + entry.compressed);
        let data: Buffer;
        try {
            data = entry.method === STORED ? Buffer.from(packed) : inflateRawSync(packed, { maxOutputLength: Math.max(1, entry.size) });
        } catch {
            throw damaged();
        }
        if (data.length !== entry.size || crc32(data) !== entry.crc) {
            throw damaged();
        }
        return data;
    },
};
