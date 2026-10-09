import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';

export const STATS_SAMPLES = join(import.meta.dirname, 'stats');

export const SAMPLE = {
    audience: 'spotify/ExampleArtist-audience-timeline.csv',
    playlists: 'spotify/ExampleArtist-playlists-28day.csv',
    songs28: 'spotify/ExampleArtist-songs-28day.csv',
    songsAll: 'spotify/ExampleArtist-songs-all.csv',
    timeline: 'spotify/Sans Filet-timeline.csv',
    instagram: 'instagram/Jul-01-2026_Sep-28-2026_1234567890123456.csv',
    instagramFr: 'instagram/Jul-01-2026_Sep-28-2026_1234567890123456_FR.csv',
    instagramLegacy: 'instagram/Nov-01-2025_Nov-30-2025_1234567890123456.csv',
    tiktokContent: 'tiktok/Content.csv',
    tiktokOverview: 'tiktok/Overview.csv',
    youtubeTable: 'youtube/Table data.csv',
    youtubeChart: 'youtube/Chart data.csv',
    youtubeTotals: 'youtube/Totals.csv',
} as const;

export const samplePath = (name: string): string => join(STATS_SAMPLES, name);

export const sampleBytes = (name: string): Buffer => readFileSync(samplePath(name));

export const sampleText = (name: string): string => sampleBytes(name).toString('utf8');

export function samplesFingerprint(): Record<string, string> {
    const files = readdirSync(STATS_SAMPLES, { recursive: true, encoding: 'utf8' })
        .filter((name) => name.endsWith('.csv'))
        .sort();
    return Object.fromEntries(
        files.map((name) => {
            const path = samplePath(name);
            const facts = statSync(path);
            return [
                name,
                `${createHash('sha256').update(readFileSync(path)).digest('hex')}:${String(facts.size)}:${String(facts.mtimeMs)}`,
            ];
        }),
    );
}

export interface ZipPart {
    name: string;
    data: Buffer;
    method?: number;
    flags?: number;
    corrupt?: boolean;
}

export function zipOf(parts: readonly ZipPart[]): Buffer {
    const locals: Buffer[] = [];
    const centrals: Buffer[] = [];
    let offset = 0;
    for (const part of parts) {
        const method = part.method ?? 8;
        const packed = method === 8 ? deflateRawSync(part.data) : part.data;
        const name = Buffer.from(part.name, 'utf8');
        const crc = part.corrupt === true ? (crc32(part.data) + 1) >>> 0 : crc32(part.data);
        const flags = (part.flags ?? 0) | 0x0800;
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(flags, 6);
        local.writeUInt16LE(method, 8);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(packed.length, 18);
        local.writeUInt32LE(part.data.length, 22);
        local.writeUInt16LE(name.length, 26);
        locals.push(local, name, packed);
        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(flags, 8);
        central.writeUInt16LE(method, 10);
        central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(packed.length, 20);
        central.writeUInt32LE(part.data.length, 24);
        central.writeUInt16LE(name.length, 28);
        central.writeUInt32LE(offset, 42);
        centrals.push(central, name);
        offset += local.length + name.length + packed.length;
    }
    const directory = Buffer.concat(centrals);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(parts.length, 8);
    end.writeUInt16LE(parts.length, 10);
    end.writeUInt32LE(directory.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, directory, end]);
}

export function excelFrInstagram(): string {
    return [
        'Post ID;Account ID;Account username;Account name;Description;Duration (sec);Publish time;Permalink;Post type;Data comment;Date;Views;Reach;Likes;Shares;Follows;Comments;Saves',
        '18000000000000001;17800000000000099;example.artist;Example Artist;Rouge Néon — dehors maintenant;24,5;08/07/2026 18:02;https://www.instagram.com/reel/EXAMPLEaa01/;IG reel;;Lifetime;5 120;3 310;241;37;9;18;44',
        '18000000000000003;17800000000000099;example.artist;Example Artist;OUT NOW — Les Heures Creuses (EP);18;10/07/2026 09:05;https://www.instagram.com/reel/EXAMPLEaa03/;IG reel;;Lifetime;7 400;5150;402;88;21;40;97',
        '',
    ].join('\r\n');
}
