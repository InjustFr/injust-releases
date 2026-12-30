import { createReadStream } from 'node:fs';
import { lstat } from 'node:fs/promises';
import { UNREADABLE_VIDEO, type VideoFormat, type VideoHeader, type VideoHeaders } from '../../Application/VideoHeaders';
import { ReadFlags } from '../../../Shared/Infrastructure/Files/ReadFlags';

export const VIDEO_MAX_BOXES = 64;
export const VIDEO_MAX_MOOV_BYTES = 16 * 1024 * 1024;

const HEADER_BYTES = 16;
const FIXED_ONE = 0x10000;

interface Box {
    readonly type: string;
    readonly start: number;
    readonly header: number;
    readonly size: number;
}

class Truncated extends Error {}

async function readRange(path: string, start: number, length: number): Promise<Buffer> {
    if (length <= 0) {
        return Buffer.alloc(0);
    }
    const chunks: Buffer[] = [];
    for await (const chunk of createReadStream(path, { flags: ReadFlags.noFollow, start, end: start + length - 1 })) {
        chunks.push(chunk as Buffer);
    }
    return Buffer.concat(chunks);
}

function boxAt(bytes: Buffer, offset: number, limit: number): Box {
    if (offset + 8 > limit) {
        throw new Truncated();
    }
    const size32 = bytes.readUInt32BE(offset);
    const type = bytes.toString('latin1', offset + 4, offset + 8);
    if (size32 === 1) {
        if (offset + 16 > limit) {
            throw new Truncated();
        }
        return { type, start: offset, header: 16, size: Number(bytes.readBigUInt64BE(offset + 8)) };
    }
    return { type, start: offset, header: 8, size: size32 === 0 ? limit - offset : size32 };
}

function children(bytes: Buffer, from: number, to: number): Box[] {
    const boxes: Box[] = [];
    let offset = from;
    while (offset + 8 <= to && boxes.length < VIDEO_MAX_BOXES * 4) {
        const box = boxAt(bytes, offset, to);
        if (box.size < box.header || box.start + box.size > to) {
            throw new Truncated();
        }
        boxes.push(box);
        offset = box.start + box.size;
    }
    return boxes;
}

const child = (bytes: Buffer, parent: Box, type: string): Box | null =>
    children(bytes, parent.start + parent.header, parent.start + parent.size).find((box) => box.type === type) ?? null;

function movieSeconds(bytes: Buffer, mvhd: Box): number | null {
    const payload = mvhd.start + mvhd.header;
    const version = bytes.readUInt8(payload);
    const timescale = version === 1 ? bytes.readUInt32BE(payload + 20) : bytes.readUInt32BE(payload + 12);
    const duration = version === 1 ? Number(bytes.readBigUInt64BE(payload + 24)) : bytes.readUInt32BE(payload + 16);
    if (timescale === 0 || duration === 0 || duration === 0xffffffff) {
        return null;
    }
    return Math.round((duration / timescale) * 1000) / 1000;
}

function trackSize(bytes: Buffer, tkhd: Box): { width: number; height: number } | null {
    const payload = tkhd.start + tkhd.header;
    const version = bytes.readUInt8(payload);
    const matrix = payload + (version === 1 ? 52 : 40);
    const width = bytes.readUInt32BE(matrix + 36) / FIXED_ONE;
    const height = bytes.readUInt32BE(matrix + 40) / FIXED_ONE;
    if (width === 0 || height === 0) {
        return null;
    }
    const a = bytes.readInt32BE(matrix);
    const b = bytes.readInt32BE(matrix + 4);
    const turned = a === 0 && b !== 0;
    return turned ? { width: Math.round(height), height: Math.round(width) } : { width: Math.round(width), height: Math.round(height) };
}

function videoTrack(bytes: Buffer, moov: Box): { width: number; height: number } | null {
    for (const trak of children(bytes, moov.start + moov.header, moov.start + moov.size).filter((box) => box.type === 'trak')) {
        const mdia = child(bytes, trak, 'mdia');
        const hdlr = mdia === null ? null : child(bytes, mdia, 'hdlr');
        if (hdlr === null || hdlr.size < hdlr.header + 12) {
            continue;
        }
        if (bytes.toString('latin1', hdlr.start + hdlr.header + 8, hdlr.start + hdlr.header + 12) !== 'vide') {
            continue;
        }
        const tkhd = child(bytes, trak, 'tkhd');
        return tkhd === null ? null : trackSize(bytes, tkhd);
    }
    return null;
}

export class NodeVideoHeaders implements VideoHeaders {
    async video(path: string): Promise<VideoHeader> {
        try {
            const facts = await lstat(path);
            if (!facts.isFile()) {
                return UNREADABLE_VIDEO;
            }
            return await this.read(path, facts.size);
        } catch {
            return UNREADABLE_VIDEO;
        }
    }

    private async read(path: string, fileSize: number): Promise<VideoHeader> {
        let offset = 0;
        let format: VideoFormat | null = null;
        let moov: { start: number; size: number; header: number } | null = null;
        for (let count = 0; count < VIDEO_MAX_BOXES && offset + 8 <= fileSize && moov === null; count += 1) {
            const head = await readRange(path, offset, Math.min(HEADER_BYTES, fileSize - offset));
            const box = boxAt(head, 0, head.length);
            const size = head.readUInt32BE(0) === 0 ? fileSize - offset : box.size;
            if (size < box.header || offset + size > fileSize) {
                return UNREADABLE_VIDEO;
            }
            if (box.type === 'ftyp' && head.length >= 12) {
                format = head.toString('latin1', 8, 12) === 'qt  ' ? 'mov' : 'mp4';
            } else if (box.type === 'moov') {
                moov = { start: offset, size, header: box.header };
            }
            offset += size;
        }
        if (moov === null) {
            return format === null ? UNREADABLE_VIDEO : { ...UNREADABLE_VIDEO, format };
        }
        const found = format ?? 'mov';
        if (moov.size > VIDEO_MAX_MOOV_BYTES) {
            return { ...UNREADABLE_VIDEO, format: found };
        }
        const bytes = await readRange(path, moov.start, moov.size);
        if (bytes.length !== moov.size) {
            return UNREADABLE_VIDEO;
        }
        try {
            const root: Box = { type: 'moov', start: 0, header: moov.header, size: moov.size };
            const mvhd = child(bytes, root, 'mvhd');
            const track = videoTrack(bytes, root);
            return {
                format: found,
                seconds: mvhd === null ? null : movieSeconds(bytes, mvhd),
                width: track?.width ?? null,
                height: track?.height ?? null,
                orientation:
                    track === null
                        ? null
                        : track.width === track.height
                          ? 'square'
                          : track.width > track.height
                            ? 'horizontal'
                            : 'vertical',
            };
        } catch (error) {
            if (error instanceof Truncated || error instanceof RangeError) {
                return UNREADABLE_VIDEO;
            }
            throw error;
        }
    }
}
