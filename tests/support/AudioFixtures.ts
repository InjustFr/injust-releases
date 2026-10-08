import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

export interface WavOptions {
    seconds?: number;
    rate?: number;
    channels?: number;
    bits?: 16 | 24;
}

export interface ToneOptions {
    seconds?: number;
    rate?: number;
    amplitude?: number;
    frequency?: number;
}

const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function write(path: string, bytes: Buffer): string {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
    return path;
}

function wavHeader(dataSize: number, rate: number, channels: number, bits: number): Buffer {
    const blockAlign = channels * (bits / 8);
    const header = Buffer.alloc(44);
    header.write('RIFF', 0, 'ascii');
    header.writeUInt32LE(36 + dataSize, 4);
    header.write('WAVE', 8, 'ascii');
    header.write('fmt ', 12, 'ascii');
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(channels, 22);
    header.writeUInt32LE(rate, 24);
    header.writeUInt32LE(rate * blockAlign, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bits, 34);
    header.write('data', 36, 'ascii');
    header.writeUInt32LE(dataSize, 40);
    return header;
}

function chunk(type: string, data: Buffer): Buffer {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body), 0);
    return Buffer.concat([length, body, crc]);
}

function extended(rate: number): Buffer {
    const buffer = Buffer.alloc(10);
    const exponent = Math.floor(Math.log2(rate));
    buffer.writeUInt16BE(16383 + exponent, 0);
    const mantissa = BigInt(Math.round(rate * 2 ** (63 - exponent)));
    buffer.writeBigUInt64BE(mantissa, 2);
    return buffer;
}

export const AudioFixtures = {
    silentWav(path: string, options: WavOptions = {}): string {
        const { seconds = 1, rate = 44_100, channels = 2, bits = 16 } = options;
        const dataSize = Math.round(seconds * rate) * channels * (bits / 8);
        return write(path, Buffer.concat([wavHeader(dataSize, rate, channels, bits), Buffer.alloc(dataSize)]));
    },

    toneWav(path: string, options: ToneOptions = {}): string {
        const { seconds = 3, rate = 22_050, amplitude = 0.25, frequency = 440 } = options;
        const frames = Math.round(seconds * rate);
        const data = Buffer.alloc(frames * 2);
        for (let frame = 0; frame < frames; frame += 1) {
            data.writeInt16LE(Math.round(amplitude * 32_767 * Math.sin((2 * Math.PI * frequency * frame) / rate)), frame * 2);
        }
        return write(path, Buffer.concat([wavHeader(data.length, rate, 1, 16), data]));
    },

    silentAiff(path: string, options: Pick<WavOptions, 'seconds' | 'rate' | 'channels' | 'bits'> = {}): string {
        const { seconds = 1, rate = 44_100, channels = 2, bits = 24 } = options;
        const frames = Math.round(seconds * rate);
        const dataSize = frames * channels * (bits / 8);
        const comm = Buffer.alloc(26);
        comm.write('COMM', 0, 'ascii');
        comm.writeUInt32BE(18, 4);
        comm.writeUInt16BE(channels, 8);
        comm.writeUInt32BE(frames, 10);
        comm.writeUInt16BE(bits, 14);
        extended(rate).copy(comm, 16);
        const ssnd = Buffer.alloc(16);
        ssnd.write('SSND', 0, 'ascii');
        ssnd.writeUInt32BE(8 + dataSize, 4);
        const form = Buffer.alloc(12);
        form.write('FORM', 0, 'ascii');
        form.writeUInt32BE(4 + comm.length + ssnd.length + dataSize, 4);
        form.write('AIFF', 8, 'ascii');
        return write(path, Buffer.concat([form, comm, ssnd, Buffer.alloc(dataSize)]));
    },

    png(path: string, width: number, height: number, grey = 0): string {
        const header = Buffer.alloc(13);
        header.writeUInt32BE(width, 0);
        header.writeUInt32BE(height, 4);
        header.writeUInt8(8, 8);
        header.writeUInt8(0, 9);
        const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width, grey)]);
        const pixels = deflateSync(Buffer.concat(Array.from({ length: height }, () => row)));
        const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        return write(path, Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', pixels), chunk('IEND', Buffer.alloc(0))]));
    },

    tinyPng(path: string): string {
        return write(path, Buffer.from(TINY_PNG, 'base64'));
    },

    text(path: string, content = 'fixture'): string {
        return write(path, Buffer.from(content, 'utf8'));
    },
};
