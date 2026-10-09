import { createHash } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import type { StatsFileContents, StatsFileReader } from '../../Application/Stats/StatsFileReader';
import { StatsFileNotImported } from '../../Domain/Stats/Exception/StatsFileNotImported';
import { StatsFileTooLarge } from '../../Domain/Stats/Exception/StatsFileTooLarge';
import { UnreadableReason, UnreadableStatsFile } from '../../Domain/Stats/Exception/UnreadableStatsFile';
import { RefusedStatFile } from '../../Domain/Stats/StatFormat';
import { STATS_FILE_BYTES_MAX } from '../../Domain/Stats/StatLimits';
import { StatText } from '../../Domain/Stats/StatText';
import { StatsZip } from './StatsZip';

const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

export class NodeStatsFileReader implements StatsFileReader {
    async read(path: string): Promise<StatsFileContents> {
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
        const bytes = await readFile(real).catch(() => null);
        if (bytes === null) {
            throw new UnreadableStatsFile(name, UnreadableReason.Missing);
        }
        if (bytes.length === 0) {
            throw new UnreadableStatsFile(name, UnreadableReason.Empty);
        }
        if (StatsZip.isZip(bytes)) {
            return {
                name,
                entries: StatsZip.entries(name, bytes).map((entry) => ({
                    name: entry.name,
                    sha256: sha256(entry.bytes),
                    ...StatText.decode(entry.bytes),
                })),
            };
        }
        return { name, entries: [{ name: null, sha256: sha256(bytes), ...StatText.decode(bytes) }] };
    }
}
