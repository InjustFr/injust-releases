import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { crc32 } from 'node:zlib';
import { build } from 'vite';

const ROOT = resolve(import.meta.dirname, '..');
const SOURCE = join(ROOT, 'integrations', 'super-productivity');
const OUT = join(ROOT, 'out', 'sp-plugin');
const STAGING = join(OUT, 'build');
const ARCHIVE = join(OUT, 'injust-releases-sp.zip');
const KB = 1024;
const MB = 1024 * KB;
const LIMITS = { 'manifest.json': 100 * KB, 'plugin.js': 5 * MB, 'index.html': 100 * KB, 'icon.svg': 100 * KB };
const NETWORK = [/\bfetch\s*\(/u, /XMLHttpRequest/u, /WebSocket/u, /\bhttps?:\/\//u, /["'`(=]\s*\/\/[\w.-]/u];
const DOS_TIME = 0;
const DOS_DATE = (1 << 5) | 1;

function storedZip(entries) {
    const locals = [];
    const centrals = [];
    let offset = 0;
    for (const { name, data } of entries) {
        const nameBytes = Buffer.from(name, 'utf8');
        const checksum = crc32(data);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(0x0800, 6);
        local.writeUInt16LE(0, 8);
        local.writeUInt16LE(DOS_TIME, 10);
        local.writeUInt16LE(DOS_DATE, 12);
        local.writeUInt32LE(checksum, 14);
        local.writeUInt32LE(data.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(nameBytes.length, 26);
        local.writeUInt16LE(0, 28);
        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(0, 10);
        central.writeUInt16LE(DOS_TIME, 12);
        central.writeUInt16LE(DOS_DATE, 14);
        central.writeUInt32LE(checksum, 16);
        central.writeUInt32LE(data.length, 20);
        central.writeUInt32LE(data.length, 24);
        central.writeUInt16LE(nameBytes.length, 28);
        central.writeUInt32LE(offset, 42);
        locals.push(local, nameBytes, data);
        centrals.push(central, nameBytes);
        offset += local.length + nameBytes.length + data.length;
    }
    const directory = Buffer.concat(centrals);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(entries.length, 8);
    end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(directory.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, directory, end]);
}

await build({ configFile: join(SOURCE, 'vite.config.ts') });

const entries = [
    { name: 'manifest.json', data: readFileSync(join(SOURCE, 'manifest.json')) },
    { name: 'plugin.js', data: readFileSync(join(STAGING, 'plugin.js')) },
    { name: 'index.html', data: readFileSync(join(SOURCE, 'index.html')) },
    { name: 'icon.svg', data: readFileSync(join(SOURCE, 'icon.svg')) },
];
for (const { name, data } of entries) {
    if (data.length > LIMITS[name]) {
        throw new Error(`${name} is larger than Super Productivity accepts.`);
    }
    if (name !== 'icon.svg') {
        const text = data.toString('utf8');
        const found = NETWORK.find((pattern) => pattern.test(text));
        if (found !== undefined) {
            throw new Error(`${name} reaches for the network (${String(found)}).`);
        }
    }
}
mkdirSync(dirname(ARCHIVE), { recursive: true });
writeFileSync(ARCHIVE, storedZip(entries));
rmSync(STAGING, { recursive: true, force: true });
console.log(`Wrote ${ARCHIVE}`);
