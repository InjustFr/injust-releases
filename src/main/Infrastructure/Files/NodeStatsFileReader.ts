import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import type { StatsFileContents, StatsFileReader } from '../../Application/Stats/StatsFileReader';
import { StatsFileNotImported } from '../../Domain/Stats/Exception/StatsFileNotImported';
import { StatsFileTooLarge } from '../../Domain/Stats/Exception/StatsFileTooLarge';
import { UnreadableReason, UnreadableStatsFile } from '../../Domain/Stats/Exception/UnreadableStatsFile';
import { RefusedStatFile } from '../../Domain/Stats/StatFormat';
import { STATS_FILE_BYTES_MAX } from '../../Domain/Stats/StatLimits';
import { StatText } from '../../Domain/Stats/StatText';
import { ReadFlags } from './ReadFlags';
import { StatsZip } from './StatsZip';

const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

const TOO_LARGE = 'too_large';

async function bounded(path: string): Promise<Buffer | typeof TOO_LARGE | null> {
    const chunks: Buffer[] = [];
    let length = 0;
    try {
        for await (const chunk of createReadStream(path, { flags: ReadFlags.noFollow, start: 0, end: STATS_FILE_BYTES_MAX })) {
            chunks.push(chunk as Buffer);
            length += (chunk as Buffer).length;
        }
    } catch {
        return null;
    }
    return length > STATS_FILE_BYTES_MAX ? TOO_LARGE : Buffer.concat(chunks);
}

export class NodeStatsFileReader implements StatsFileReader {
    async read(path: string, bytesMax: number = STATS_FILE_BYTES_MAX): Promise<StatsFileContents> {
        const name = basename(path).normalize('NFC');
        let real: string;
        try {
            real = (await realpath(path)).normalize('NFC');
        } catch {
            throw new UnreadableStatsFile(name, UnreadableReason.Missing);
        }
        const facts = await stat(real).catch(() => null);
        if (facts?.isFile() !== true) {
            throw new UnreadableStatsFile(name, UnreadableReason.Missing);
        }
        if (facts.size > STATS_FILE_BYTES_MAX) {
            throw new StatsFileTooLarge(name);
        }
        if (/\.xlsx$/iu.test(name)) {
            throw new StatsFileNotImported(RefusedStatFile.Xlsx);
        }
        const bytes = await bounded(real);
        if (bytes === TOO_LARGE) {
            throw new StatsFileTooLarge(name);
        }
        if (bytes === null) {
            throw new UnreadableStatsFile(name, UnreadableReason.Missing);
        }
        if (bytes.length === 0) {
            throw new UnreadableStatsFile(name, UnreadableReason.Empty);
        }
        if (StatsZip.isZip(bytes)) {
            const entries = StatsZip.entries(name, bytes, bytesMax);
            return {
                name,
                bytes: entries.reduce((total, entry) => total + (entry.bytes?.length ?? 0), 0),
                entries: entries.map((entry) =>
                    entry.bytes === null
                        ? { name: entry.name, sha256: '', text: '', encodingNote: null, refusal: entry.refusal }
                        : { name: entry.name, sha256: sha256(entry.bytes), ...StatText.decode(entry.bytes), refusal: null },
                ),
            };
        }
        if (bytes.length > bytesMax) {
            throw new StatsFileTooLarge(name);
        }
        return { name, bytes: bytes.length, entries: [{ name: null, sha256: sha256(bytes), ...StatText.decode(bytes), refusal: null }] };
    }
}
