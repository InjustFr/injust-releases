import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import type { MediaHeaders } from '../../Application/Library/MediaHeaders';
import {
    AudioFormat,
    ImageColour,
    ImageFormat,
    UnknownHeaders,
    type AudioHeader,
    type ImageHeader,
} from '../../Domain/Library/MediaHeader';
import { ReadFlags } from './ReadFlags';

export const IMAGE_READ_MAX = 512 * 1024;
export const AUDIO_READ_MAX = 64 * 1024;
export const AUDIO_CHUNKS_MAX = 64;

const MP3_RATES: Readonly<Record<number, readonly number[]>> = {
    3: [44100, 48000, 32000],
    2: [22050, 24000, 16000],
    0: [11025, 12000, 8000],
};

class RangeReader {
    private left: number;

    constructor(
        private readonly path: string,
        readonly size: number,
        budget: number,
    ) {
        this.left = budget;
    }

    async read(offset: number, length: number): Promise<Buffer | null> {
        if (offset < 0 || length <= 0 || offset + length > this.size || length > this.left) {
            return null;
        }
        this.left -= length;
        const chunks: Buffer[] = [];
        for await (const chunk of createReadStream(this.path, { flags: ReadFlags.follow, start: offset, end: offset + length - 1 })) {
            chunks.push(chunk as Buffer);
        }
        const bytes = Buffer.concat(chunks);
        return bytes.length === length ? bytes : null;
    }
}

const ascii = (bytes: Buffer, at: number, length: number): string => bytes.toString('latin1', at, at + length);

function extended80(bytes: Buffer, at: number): number {
    const exponent = bytes.readUInt16BE(at) & 0x7fff;
    const mantissa = bytes.readUInt32BE(at + 2) * 2 ** 32 + bytes.readUInt32BE(at + 6);
    if (exponent === 0 && mantissa === 0) {
        return 0;
    }
    return Math.round(mantissa * 2 ** (exponent - 16383 - 63));
}

function pngHeader(bytes: Buffer): ImageHeader {
    if (bytes.length < 26 || ascii(bytes, 12, 4) !== 'IHDR') {
        return { ...UnknownHeaders.image(), format: ImageFormat.Png };
    }
    const type = bytes.readUInt8(25);
    const colour =
        type === 0 || type === 4
            ? ImageColour.Grey
            : type === 2 || type === 6
              ? ImageColour.Rgb
              : type === 3
                ? ImageColour.Indexed
                : ImageColour.Unknown;
    return { format: ImageFormat.Png, width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), colour };
}

const isSof = (marker: number): boolean => marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;

function jpegHeader(bytes: Buffer): ImageHeader {
    let at = 2;
    while (at + 4 <= bytes.length) {
        if (bytes.readUInt8(at) !== 0xff) {
            break;
        }
        const marker = bytes.readUInt8(at + 1);
        if (marker === 0xff) {
            at += 1;
            continue;
        }
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
            at += 2;
            continue;
        }
        const length = bytes.readUInt16BE(at + 2);
        if (isSof(marker)) {
            if (at + 10 > bytes.length) {
                break;
            }
            const components = bytes.readUInt8(at + 9);
            const colour =
                components === 1
                    ? ImageColour.Grey
                    : components === 3
                      ? ImageColour.Rgb
                      : components === 4
                        ? ImageColour.Cmyk
                        : ImageColour.Unknown;
            return { format: ImageFormat.Jpeg, width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5), colour };
        }
        if (marker === 0xd9 || marker === 0xda || length < 2) {
            break;
        }
        at += 2 + length;
    }
    return { ...UnknownHeaders.image(), format: ImageFormat.Jpeg };
}

function imageHeader(bytes: Buffer): ImageHeader {
    if (bytes.length >= 8 && bytes.readUInt32BE(0) === 0x89504e47 && bytes.readUInt32BE(4) === 0x0d0a1a0a) {
        return pngHeader(bytes);
    }
    if (bytes.length >= 3 && bytes.readUInt8(0) === 0xff && bytes.readUInt8(1) === 0xd8 && bytes.readUInt8(2) === 0xff) {
        return jpegHeader(bytes);
    }
    if (bytes.length >= 10 && ascii(bytes, 0, 4) === 'GIF8') {
        return { format: ImageFormat.Gif, width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8), colour: ImageColour.Indexed };
    }
    if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
        return { ...UnknownHeaders.image(), format: ImageFormat.Webp };
    }
    return UnknownHeaders.image();
}

async function wavHeader(reader: RangeReader, rf64: boolean): Promise<AudioHeader> {
    const result = { ...UnknownHeaders.audio(), format: AudioFormat.Wav };
    let at = 12;
    let byteRate: number | null = null;
    let dataSize: number | null = null;
    let ds64: number | null = null;
    for (let chunk = 0; chunk < AUDIO_CHUNKS_MAX && at + 8 <= reader.size; chunk += 1) {
        const head = await reader.read(at, 8);
        if (head === null) {
            break;
        }
        const id = ascii(head, 0, 4);
        const size = head.readUInt32LE(4);
        if (id === 'ds64' && rf64) {
            const body = await reader.read(at + 8, 24);
            if (body !== null) {
                ds64 = Number(body.readBigUInt64LE(8));
            }
        } else if (id === 'fmt ') {
            const body = await reader.read(at + 8, 16);
            if (body === null) {
                break;
            }
            result.channels = body.readUInt16LE(2);
            result.sampleRate = body.readUInt32LE(4);
            byteRate = body.readUInt32LE(8);
            result.bitDepth = body.readUInt16LE(14);
        } else if (id === 'data') {
            dataSize = rf64 && size === 0xffffffff ? ds64 : size;
            break;
        }
        at += 8 + size + (size % 2);
    }
    if (byteRate !== null && byteRate > 0 && dataSize !== null) {
        result.seconds = dataSize / byteRate;
    }
    return result;
}

async function aiffHeader(reader: RangeReader): Promise<AudioHeader> {
    const result = { ...UnknownHeaders.audio(), format: AudioFormat.Aiff };
    let at = 12;
    for (let chunk = 0; chunk < AUDIO_CHUNKS_MAX && at + 8 <= reader.size; chunk += 1) {
        const head = await reader.read(at, 8);
        if (head === null) {
            break;
        }
        const size = head.readUInt32BE(4);
        if (ascii(head, 0, 4) === 'COMM') {
            const body = await reader.read(at + 8, 18);
            if (body === null) {
                break;
            }
            const frames = body.readUInt32BE(2);
            const rate = extended80(body, 8);
            result.channels = body.readUInt16BE(0);
            result.bitDepth = body.readUInt16BE(6);
            result.sampleRate = rate;
            result.seconds = rate > 0 ? frames / rate : null;
            break;
        }
        at += 8 + size + (size % 2);
    }
    return result;
}

async function flacHeader(reader: RangeReader): Promise<AudioHeader> {
    const result = { ...UnknownHeaders.audio(), format: AudioFormat.Flac };
    const block = await reader.read(4, 4 + 18);
    if (block === null || (block.readUInt8(0) & 0x7f) !== 0) {
        return result;
    }
    const info = block.subarray(4);
    const rate = (info.readUInt8(10) << 12) | (info.readUInt8(11) << 4) | (info.readUInt8(12) >> 4);
    const channels = ((info.readUInt8(12) >> 1) & 0x07) + 1;
    const bits = (((info.readUInt8(12) & 0x01) << 4) | (info.readUInt8(13) >> 4)) + 1;
    const samples = (info.readUInt8(13) & 0x0f) * 2 ** 32 + info.readUInt32BE(14);
    return {
        format: AudioFormat.Flac,
        sampleRate: rate,
        bitDepth: bits,
        channels,
        seconds: rate > 0 && samples > 0 ? samples / rate : null,
    };
}

async function mp3Header(reader: RangeReader, start: Buffer): Promise<AudioHeader> {
    const result = { ...UnknownHeaders.audio(), format: AudioFormat.Mp3 };
    let at = 0;
    if (ascii(start, 0, 3) === 'ID3') {
        at = 10 + ((start.readUInt8(6) << 21) | (start.readUInt8(7) << 14) | (start.readUInt8(8) << 7) | start.readUInt8(9));
    }
    const frame = await reader.read(at, 4);
    if (frame?.readUInt8(0) !== 0xff || (frame.readUInt8(1) & 0xe0) !== 0xe0) {
        return result;
    }
    const version = (frame.readUInt8(1) >> 3) & 0x03;
    const rate = MP3_RATES[version]?.[(frame.readUInt8(2) >> 2) & 0x03] ?? null;
    return { ...result, sampleRate: rate, channels: frame.readUInt8(3) >> 6 === 3 ? 1 : 2 };
}

async function mp4Header(reader: RangeReader): Promise<AudioHeader> {
    const result: { -readonly [K in keyof AudioHeader]: AudioHeader[K] } = { ...UnknownHeaders.audio(), format: AudioFormat.M4a };
    let boxes = 0;
    const walk = async (from: number, to: number): Promise<void> => {
        let at = from;
        while (at + 8 <= to && boxes < AUDIO_CHUNKS_MAX) {
            boxes += 1;
            const head = await reader.read(at, 16);
            const short = head ?? (await reader.read(at, 8));
            if (short === null) {
                return;
            }
            const type = ascii(short, 4, 4);
            let size = short.readUInt32BE(0);
            let body = 8;
            if (size === 1 && head !== null) {
                size = Number(head.readBigUInt64BE(8));
                body = 16;
            } else if (size === 0) {
                size = to - at;
            }
            if (size < body) {
                return;
            }
            if (['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(type)) {
                await walk(at + body, Math.min(at + size, to));
            } else if (type === 'mdhd' && result.seconds === null) {
                const box = await reader.read(at + body, 32);
                if (box !== null) {
                    const v1 = box.readUInt8(0) === 1;
                    const scale = v1 ? box.readUInt32BE(20) : box.readUInt32BE(12);
                    const duration = v1 ? Number(box.readBigUInt64BE(24)) : box.readUInt32BE(16);
                    result.seconds = scale > 0 ? duration / scale : null;
                    result.sampleRate = scale;
                }
            } else if (type === 'stsd' && result.channels === null) {
                const box = await reader.read(at + body, 8 + 8 + 28);
                if (box !== null && ascii(box, 12, 4) === 'mp4a') {
                    result.channels = box.readUInt16BE(16 + 16);
                    result.sampleRate = box.readUInt16BE(16 + 24);
                }
            }
            at += size;
        }
    };
    await walk(0, reader.size);
    return result;
}

async function audioHeader(reader: RangeReader): Promise<AudioHeader> {
    const start = await reader.read(0, Math.min(12, reader.size));
    if (start === null || start.length < 4) {
        return UnknownHeaders.audio();
    }
    const magic = ascii(start, 0, 4);
    if ((magic === 'RIFF' || magic === 'RF64') && start.length >= 12 && ascii(start, 8, 4) === 'WAVE') {
        return wavHeader(reader, magic === 'RF64');
    }
    if (magic === 'FORM' && start.length >= 12 && (ascii(start, 8, 4) === 'AIFF' || ascii(start, 8, 4) === 'AIFC')) {
        return aiffHeader(reader);
    }
    if (magic === 'fLaC') {
        return flacHeader(reader);
    }
    if (start.length >= 8 && ascii(start, 4, 4) === 'ftyp') {
        return mp4Header(reader);
    }
    if (magic.startsWith('ID3') || (start.readUInt8(0) === 0xff && (start.readUInt8(1) & 0xe0) === 0xe0)) {
        return mp3Header(reader, start);
    }
    return UnknownHeaders.audio();
}

export class NodeMediaHeaders implements MediaHeaders {
    async image(path: string): Promise<ImageHeader | null> {
        const reader = await NodeMediaHeaders.reader(path, IMAGE_READ_MAX);
        if (reader === null) {
            return null;
        }
        try {
            const bytes = await reader.read(0, Math.min(IMAGE_READ_MAX, reader.size));
            return bytes === null ? UnknownHeaders.image() : imageHeader(bytes);
        } catch {
            return UnknownHeaders.image();
        }
    }

    async audio(path: string): Promise<AudioHeader | null> {
        const reader = await NodeMediaHeaders.reader(path, AUDIO_READ_MAX);
        if (reader === null) {
            return null;
        }
        try {
            return await audioHeader(reader);
        } catch {
            return UnknownHeaders.audio();
        }
    }

    private static async reader(path: string, budget: number): Promise<RangeReader | null> {
        try {
            const facts = await stat(path);
            return facts.isFile() ? new RangeReader(path, facts.size, budget) : null;
        } catch {
            return null;
        }
    }
}
