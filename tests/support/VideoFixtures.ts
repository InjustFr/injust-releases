import { closeSync, mkdirSync, openSync, writeFileSync, writeSync } from 'node:fs';
import { dirname } from 'node:path';

export interface Mp4Options {
    brand?: 'isom' | 'qt  ';
    timescale?: number;
    duration?: number;
    width?: number;
    height?: number;
    turned?: boolean;
    moovFirst?: boolean;
    soundFirst?: boolean;
    mdatBytes?: number;
}

const FIXED = 0x10000;

export function box(type: string, ...parts: Buffer[]): Buffer {
    const payload = Buffer.concat(parts);
    const header = Buffer.alloc(8);
    header.writeUInt32BE(payload.length + 8, 0);
    header.write(type, 4, 'latin1');
    return Buffer.concat([header, payload]);
}

function u32(...values: number[]): Buffer {
    const bytes = Buffer.alloc(values.length * 4);
    values.forEach((value, index) => {
        bytes.writeInt32BE(value | 0, index * 4);
    });
    return bytes;
}

function mvhd(timescale: number, duration: number): Buffer {
    return box(
        'mvhd',
        u32(0, 0, 0, timescale, duration, FIXED),
        Buffer.from([1, 0]),
        Buffer.alloc(10),
        u32(FIXED, 0, 0, 0, FIXED, 0, 0, 0, 0x40000000),
        Buffer.alloc(24),
        u32(3),
    );
}

function tkhd(width: number, height: number, turned: boolean): Buffer {
    const matrix = turned ? u32(0, FIXED, 0, -FIXED, 0, 0, 0, 0, 0x40000000) : u32(FIXED, 0, 0, 0, FIXED, 0, 0, 0, 0x40000000);
    return box('tkhd', u32(3, 0, 0, 1, 0, 0), Buffer.alloc(8), Buffer.alloc(8), matrix, u32(width * FIXED, height * FIXED));
}

function trak(handler: 'vide' | 'soun', width: number, height: number, turned: boolean): Buffer {
    const hdlr = box('hdlr', u32(0, 0), Buffer.from(handler, 'latin1'), Buffer.alloc(12), Buffer.from([0]));
    return box('trak', tkhd(handler === 'vide' ? width : 0, handler === 'vide' ? height : 0, turned), box('mdia', hdlr));
}

export function mp4Bytes(options: Mp4Options = {}): Buffer {
    const ftyp = box('ftyp', Buffer.from(options.brand ?? 'isom', 'latin1'), u32(0), Buffer.from('isommp41', 'latin1'));
    const tracks = [
        ...(options.soundFirst === true ? [trak('soun', 0, 0, false)] : []),
        trak('vide', options.width ?? 1920, options.height ?? 1080, options.turned ?? false),
    ];
    const moov = box('moov', mvhd(options.timescale ?? 600, options.duration ?? 7650), ...tracks);
    const mdat = box('mdat', Buffer.alloc(options.mdatBytes ?? 64, 7));
    return options.moovFirst === true ? Buffer.concat([ftyp, moov, mdat]) : Buffer.concat([ftyp, mdat, moov]);
}

export function writeMp4(path: string, options: Mp4Options = {}): string {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, mp4Bytes(options));
    return path;
}

export function writeSparseMp4(path: string, gapBytes: number): string {
    mkdirSync(dirname(path), { recursive: true });
    const ftyp = box('ftyp', Buffer.from('isom', 'latin1'), u32(0), Buffer.from('isommp41', 'latin1'));
    const mdatHeader = Buffer.alloc(16);
    mdatHeader.writeUInt32BE(1, 0);
    mdatHeader.write('mdat', 4, 'latin1');
    mdatHeader.writeBigUInt64BE(BigInt(gapBytes + 16), 8);
    const moov = box('moov', mvhd(1000, 30_000), trak('vide', 1080, 1920, false));
    const descriptor = openSync(path, 'w');
    try {
        writeSync(descriptor, Buffer.concat([ftyp, mdatHeader]), 0, ftyp.length + 16, 0);
        writeSync(descriptor, moov, 0, moov.length, ftyp.length + 16 + gapBytes);
    } finally {
        closeSync(descriptor);
    }
    return path;
}
