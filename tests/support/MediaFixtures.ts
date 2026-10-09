import { mkdirSync, readFileSync, truncateSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

function write(path: string, bytes: Buffer): string {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
    return path;
}

const u16be = (value: number): Buffer => {
    const buffer = Buffer.alloc(2);
    buffer.writeUInt16BE(value);
    return buffer;
};
const u32be = (value: number): Buffer => {
    const buffer = Buffer.alloc(4);
    buffer.writeUInt32BE(value);
    return buffer;
};
const u16le = (value: number): Buffer => {
    const buffer = Buffer.alloc(2);
    buffer.writeUInt16LE(value);
    return buffer;
};
const u32le = (value: number): Buffer => {
    const buffer = Buffer.alloc(4);
    buffer.writeUInt32LE(value);
    return buffer;
};
const ascii = (text: string): Buffer => Buffer.from(text, 'latin1');

function riffChunk(id: string, body: Buffer): Buffer {
    return Buffer.concat([ascii(id), u32le(body.length), body, body.length % 2 === 1 ? Buffer.alloc(1) : Buffer.alloc(0)]);
}

function box(type: string, ...children: Buffer[]): Buffer {
    const body = Buffer.concat(children);
    return Buffer.concat([u32be(body.length + 8), ascii(type), body]);
}

function extended(rate: number): Buffer {
    const buffer = Buffer.alloc(10);
    const exponent = Math.floor(Math.log2(rate));
    buffer.writeUInt16BE(16383 + exponent, 0);
    buffer.writeBigUInt64BE(BigInt(Math.round(rate * 2 ** (63 - exponent))), 2);
    return buffer;
}

export interface WavFixture {
    rate: number;
    bits: number;
    channels: number;
    seconds: number;
    list?: boolean;
}

export class MediaFixtures {
    constructor(private readonly folder: string) {}

    path(name: string): string {
        return join(this.folder, name);
    }

    jpeg(name: string, width: number, height: number, components: number, app1 = false): string {
        const sof = Buffer.concat([
            Buffer.from([0xff, 0xc0]),
            u16be(8 + components * 3),
            Buffer.from([8]),
            u16be(height),
            u16be(width),
            Buffer.from([components]),
            Buffer.alloc(components * 3, 1),
        ]);
        const exif = app1 ? Buffer.concat([Buffer.from([0xff, 0xe1]), u16be(2 + 64), Buffer.alloc(64, 0x45)]) : Buffer.alloc(0);
        const jfif = Buffer.concat([Buffer.from([0xff, 0xe0]), u16be(16), ascii('JFIF\0'), Buffer.alloc(9)]);
        return write(this.path(name), Buffer.concat([Buffer.from([0xff, 0xd8]), jfif, exif, sof, Buffer.from([0xff, 0xd9])]));
    }

    png(name: string, width: number, height: number, colourType: number): string {
        const ihdr = Buffer.concat([u32be(width), u32be(height), Buffer.from([8, colourType, 0, 0, 0])]);
        return write(
            this.path(name),
            Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), u32be(13), ascii('IHDR'), ihdr, Buffer.alloc(4)]),
        );
    }

    wav(name: string, fixture: WavFixture): string {
        const blockAlign = fixture.channels * (fixture.bits / 8);
        const byteRate = fixture.rate * blockAlign;
        const fmt = Buffer.concat([
            u16le(1),
            u16le(fixture.channels),
            u32le(fixture.rate),
            u32le(byteRate),
            u16le(blockAlign),
            u16le(fixture.bits),
        ]);
        const dataSize = Math.round(byteRate * fixture.seconds);
        const list =
            fixture.list === true ? riffChunk('LIST', Buffer.concat([ascii('INFO'), riffChunk('INAM', ascii('Song\0'))])) : Buffer.alloc(0);
        const header = Buffer.concat([riffChunk('fmt ', fmt), list, ascii('data'), u32le(dataSize)]);
        const path = write(this.path(name), Buffer.concat([ascii('RIFF'), u32le(4 + header.length + dataSize), ascii('WAVE'), header]));
        truncateSync(path, 12 + header.length + dataSize);
        return path;
    }

    rf64(name: string, rate: number, bits: number, seconds: number): string {
        const byteRate = rate * 2 * (bits / 8);
        const dataSize = byteRate * seconds;
        const ds64 = Buffer.alloc(28);
        ds64.writeBigUInt64LE(BigInt(dataSize + 80), 0);
        ds64.writeBigUInt64LE(BigInt(dataSize), 8);
        const fmt = Buffer.concat([u16le(1), u16le(2), u32le(rate), u32le(byteRate), u16le(2 * (bits / 8)), u16le(bits)]);
        const header = Buffer.concat([riffChunk('ds64', ds64), riffChunk('fmt ', fmt), ascii('data'), u32le(0xffffffff)]);
        return write(this.path(name), Buffer.concat([ascii('RF64'), u32le(0xffffffff), ascii('WAVE'), header, Buffer.alloc(16)]));
    }

    aiff(name: string, rate: number, bits: number, frames: number): string {
        const comm = Buffer.concat([u16be(2), u32be(frames), u16be(bits), extended(rate)]);
        const body = Buffer.concat([ascii('AIFF'), ascii('COMM'), u32be(comm.length), comm, ascii('SSND'), u32be(8), Buffer.alloc(8)]);
        return write(this.path(name), Buffer.concat([ascii('FORM'), u32be(body.length), body]));
    }

    flac(name: string, rate: number, bits: number, channels: number, samples: number): string {
        const info = Buffer.alloc(34);
        info.writeUInt16BE(4096, 0);
        info.writeUInt16BE(4096, 2);
        info.writeUInt8((rate >> 12) & 0xff, 10);
        info.writeUInt8((rate >> 4) & 0xff, 11);
        info.writeUInt8(((rate & 0x0f) << 4) | ((channels - 1) << 1) | (((bits - 1) >> 4) & 0x01), 12);
        info.writeUInt8((((bits - 1) & 0x0f) << 4) | Math.floor(samples / 2 ** 32), 13);
        info.writeUInt32BE(samples % 2 ** 32, 14);
        const header = Buffer.from([0x80, 0, 0, 34]);
        return write(this.path(name), Buffer.concat([ascii('fLaC'), header, info]));
    }

    mp3(name: string): string {
        const id3 = Buffer.concat([ascii('ID3'), Buffer.from([3, 0, 0, 0, 0, 0, 20]), Buffer.alloc(20)]);
        const frame = Buffer.from([0xff, 0xfb, 0x90, 0x44]);
        return write(this.path(name), Buffer.concat([id3, frame, Buffer.alloc(400)]));
    }

    m4a(name: string, rate: number, seconds: number): string {
        const mdhd = Buffer.concat([Buffer.alloc(4), u32be(0), u32be(0), u32be(rate), u32be(rate * seconds), Buffer.alloc(4)]);
        const mp4a = Buffer.concat([
            Buffer.alloc(6),
            u16be(1),
            Buffer.alloc(8),
            u16be(2),
            u16be(16),
            Buffer.alloc(4),
            u16be(rate),
            u16be(0),
        ]);
        const stsd = Buffer.concat([Buffer.alloc(4), u32be(1), u32be(mp4a.length + 8), ascii('mp4a'), mp4a]);
        const moov = box('moov', box('trak', box('mdia', box('mdhd', mdhd), box('minf', box('stbl', box('stsd', stsd))))));
        return write(this.path(name), Buffer.concat([box('ftyp', ascii('M4A '), u32be(0)), box('mdat', Buffer.alloc(64)), moov]));
    }

    truncated(name: string, from: string, bytes: number): string {
        return write(this.path(name), readFileSync(from).subarray(0, bytes));
    }

    sparse(name: string, size: number, head: Buffer): string {
        const path = write(this.path(name), head);
        truncateSync(path, size);
        return path;
    }
}
