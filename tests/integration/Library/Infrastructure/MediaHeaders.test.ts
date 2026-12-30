import { utimesSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { MediaHeaders } from '../../../../src/main/Library/Application/MediaHeaders';
import type { AudioHeader, ImageHeader } from '../../../../src/main/Library/Domain/MediaHeader';
import { CachedMediaHeaders } from '../../../../src/main/Library/Infrastructure/Files/CachedMediaHeaders';
import { NodeFileSystem } from '../../../../src/main/Library/Infrastructure/Files/NodeFileSystem';
import { NodeMediaHeaders } from '../../../../src/main/Library/Infrastructure/Files/NodeMediaHeaders';
import { MediaFixtures } from '../../../support/MediaFixtures';
import { createTempDir, type TempDir } from '../../../support/TempDir';

const UNKNOWN_AUDIO = { format: 'other', sampleRate: null, bitDepth: null, channels: null, seconds: null };

describe('U13 header probes', () => {
    let dir: TempDir;
    let files: MediaFixtures;
    const headers = new NodeMediaHeaders();

    beforeEach(() => {
        dir = createTempDir();
        files = new MediaFixtures(dir.path);
    });

    afterEach(() => {
        dir.dispose();
    });

    it.each([
        [1, 'grey'],
        [3, 'rgb'],
        [4, 'cmyk'],
    ] as const)('reads a JPEG with %i components as %s', async (components, colour) => {
        expect(await headers.image(files.jpeg(`c${String(components)}.jpg`, 3000, 2000, components))).toEqual({
            format: 'jpeg',
            width: 3000,
            height: 2000,
            colour,
        });
    });

    it('walks past an APP1 block to the SOF marker', async () => {
        expect(await headers.image(files.jpeg('exif.jpg', 1400, 1400, 3, true))).toEqual({
            format: 'jpeg',
            width: 1400,
            height: 1400,
            colour: 'rgb',
        });
    });

    it.each([
        [0, 'grey'],
        [2, 'rgb'],
        [3, 'indexed'],
        [6, 'rgb'],
    ] as const)('reads a PNG of colour type %i as %s', async (type, colour) => {
        expect(await headers.image(files.png(`t${String(type)}.png`, 3000, 3000, type))).toEqual({
            format: 'png',
            width: 3000,
            height: 3000,
            colour,
        });
    });

    it('reads a 16-bit 44.1 kHz WAV and a 24-bit 48 kHz WAV with a LIST chunk before data', async () => {
        expect(await headers.audio(files.wav('a.wav', { rate: 44100, bits: 16, channels: 2, seconds: 2 }))).toEqual({
            format: 'wav',
            sampleRate: 44100,
            bitDepth: 16,
            channels: 2,
            seconds: 2,
        });
        expect(await headers.audio(files.wav('b.wav', { rate: 48000, bits: 24, channels: 2, seconds: 212, list: true }))).toEqual({
            format: 'wav',
            sampleRate: 48000,
            bitDepth: 24,
            channels: 2,
            seconds: 212,
        });
    });

    it('reads an RF64 WAV through its ds64 chunk', async () => {
        expect(await headers.audio(files.rf64('c.wav', 96000, 24, 30))).toEqual({
            format: 'wav',
            sampleRate: 96000,
            bitDepth: 24,
            channels: 2,
            seconds: 30,
        });
    });

    it('reads an AIFF with its 80-bit rate, a FLAC, an MP3 and an M4A', async () => {
        expect(await headers.audio(files.aiff('d.aif', 44100, 24, 44100 * 3))).toEqual({
            format: 'aiff',
            sampleRate: 44100,
            bitDepth: 24,
            channels: 2,
            seconds: 3,
        });
        expect(await headers.audio(files.flac('e.flac', 96000, 24, 2, 96000 * 5))).toEqual({
            format: 'flac',
            sampleRate: 96000,
            bitDepth: 24,
            channels: 2,
            seconds: 5,
        });
        expect(await headers.audio(files.mp3('f.mp3'))).toEqual({
            format: 'mp3',
            sampleRate: 44100,
            bitDepth: null,
            channels: 2,
            seconds: null,
        });
        expect(await headers.audio(files.m4a('g.m4a', 44100, 7))).toEqual({
            format: 'm4a',
            sampleRate: 44100,
            bitDepth: null,
            channels: 2,
            seconds: 7,
        });
    });

    it('gives other with nulls for a truncated or unknown file, and null for a missing one', async () => {
        const wav = files.wav('full.wav', { rate: 44100, bits: 16, channels: 2, seconds: 1 });
        expect(await headers.audio(files.truncated('cut.wav', wav, 14))).toEqual({ ...UNKNOWN_AUDIO, format: 'wav' });
        expect(await headers.audio(files.truncated('cut.flac', files.flac('x.flac', 44100, 16, 2, 10), 10))).toEqual({
            ...UNKNOWN_AUDIO,
            format: 'flac',
        });
        expect(await headers.image(files.truncated('cut.png', files.png('x.png', 10, 10, 2), 12))).toEqual({
            format: 'png',
            width: null,
            height: null,
            colour: 'unknown',
        });
        expect(await headers.image(files.truncated('cut.jpg', files.jpeg('x.jpg', 10, 10, 3), 25))).toEqual({
            format: 'jpeg',
            width: null,
            height: null,
            colour: 'unknown',
        });
        expect(await headers.audio(files.truncated('notes.txt', files.png('y.png', 1, 1, 0), 3))).toEqual(UNKNOWN_AUDIO);
        expect(await headers.audio(files.path('missing.wav'))).toBeNull();
        expect(await headers.image(dir.path)).toBeNull();
    });

    it('reads a 2 GB sparse file in bounded bytes', async () => {
        const head = Buffer.alloc(16);
        head.write('RIFF', 0, 'latin1');
        head.write('WAVE', 8, 'latin1');
        head.write('junk', 12, 'latin1');
        const started = performance.now();
        expect(await headers.audio(files.sparse('huge.wav', 2 * 1024 ** 3, head))).toEqual({ ...UNKNOWN_AUDIO, format: 'wav' });
        expect(await headers.image(files.sparse('huge.jpg', 2 * 1024 ** 3, Buffer.from([0xff, 0xd8, 0xff])))).toMatchObject({
            format: 'jpeg',
        });
        expect(performance.now() - started).toBeLessThan(2000);
    });
});

class CountingHeaders implements MediaHeaders {
    reads = 0;

    constructor(private readonly inner: MediaHeaders) {}

    image(path: string): Promise<ImageHeader | null> {
        this.reads += 1;
        return this.inner.image(path);
    }

    audio(path: string): Promise<AudioHeader | null> {
        this.reads += 1;
        return this.inner.audio(path);
    }
}

describe('CachedMediaHeaders', () => {
    let dir: TempDir;
    let files: MediaFixtures;

    beforeEach(() => {
        dir = createTempDir();
        files = new MediaFixtures(dir.path);
    });

    afterEach(() => {
        dir.dispose();
    });

    it('reads an unchanged file once, again after a change of size or time, and keeps at most its capacity', async () => {
        const counting = new CountingHeaders(new NodeMediaHeaders());
        const cache = new CachedMediaHeaders(counting, new NodeFileSystem(), 2);
        const cover = files.png('cover.png', 3000, 3000, 2);
        await cache.image(cover);
        await cache.image(cover);
        expect(counting.reads).toBe(1);
        utimesSync(cover, new Date('2027-01-01T00:00:00Z'), new Date('2027-01-01T00:00:00Z'));
        await cache.image(cover);
        expect(counting.reads).toBe(2);
        files.png('cover.png', 1000, 1000, 2);
        utimesSync(cover, new Date('2027-02-01T00:00:00Z'), new Date('2027-02-01T00:00:00Z'));
        expect(await cache.image(cover)).toMatchObject({ width: 1000 });
        expect(counting.reads).toBe(3);
        await cache.audio(files.wav('a.wav', { rate: 44100, bits: 16, channels: 2, seconds: 1 }));
        expect(cache.size()).toBe(2);
        expect(await cache.image(files.path('gone.png'))).toBeNull();
    });
});
