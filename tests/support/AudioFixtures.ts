import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export interface WavOptions {
    seconds?: number;
    rate?: number;
    channels?: number;
    bits?: 16 | 24;
}

const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function write(path: string, bytes: Buffer): string {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
    return path;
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
        const blockAlign = channels * (bits / 8);
        const dataSize = Math.round(seconds * rate) * blockAlign;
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
        return write(path, Buffer.concat([header, Buffer.alloc(dataSize)]));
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

    tinyPng(path: string): string {
        return write(path, Buffer.from(TINY_PNG, 'base64'));
    },

    text(path: string, content = 'fixture'): string {
        return write(path, Buffer.from(content, 'utf8'));
    },
};
