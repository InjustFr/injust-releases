import { statSync, truncateSync, utimesSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CachedVideoHeaders } from '../../../../src/main/Library/Application/CachedVideoHeaders';
import type { VideoHeader, VideoHeaders } from '../../../../src/main/Library/Application/VideoHeaders';
import { NodeFileSystem } from '../../../../src/main/Library/Infrastructure/Files/NodeFileSystem';
import { NodeVideoHeaders } from '../../../../src/main/Library/Infrastructure/Files/NodeVideoHeaders';
import { createTempDir, type TempDir } from '../../../support/TempDir';
import { mp4Bytes, writeMp4, writeSparseMp4 } from '../../../support/VideoFixtures';

const UNREADABLE = { format: 'other', seconds: null, width: null, height: null, orientation: null };

describe('video header probes (J11, U13 rules)', () => {
    let dir: TempDir;
    const headers = new NodeVideoHeaders();

    beforeEach(() => {
        dir = createTempDir();
    });

    afterEach(() => {
        dir.dispose();
    });

    it('reads an MP4 with its moov at the end and a 90° matrix as vertical', async () => {
        const path = writeMp4(dir.join('snh_gtr_take3.mp4'), { width: 1920, height: 1080, turned: true, soundFirst: true });
        expect(await headers.video(path)).toEqual({ format: 'mp4', seconds: 12.75, width: 1080, height: 1920, orientation: 'vertical' });
    });

    it('reads a QuickTime movie with its moov first', async () => {
        const path = writeMp4(dir.join('perf.mov'), {
            brand: 'qt  ',
            moovFirst: true,
            width: 1080,
            height: 1080,
            timescale: 1000,
            duration: 9000,
        });
        expect(await headers.video(path)).toEqual({ format: 'mov', seconds: 9, width: 1080, height: 1080, orientation: 'square' });
    });

    it('gives no duration for a fragmented file whose movie lasts 0', async () => {
        const path = writeMp4(dir.join('fragment.mp4'), { duration: 0 });
        expect(await headers.video(path)).toMatchObject({ format: 'mp4', seconds: null, orientation: 'horizontal' });
    });

    it('gives other with nulls for a truncated file, a file that is not a video, a folder and a missing file', async () => {
        const bytes = mp4Bytes();
        writeFileSync(dir.join('cut.mp4'), bytes.subarray(0, bytes.length - 40));
        writeFileSync(dir.join('notes.mov'), 'not a movie at all');
        expect(await headers.video(dir.join('cut.mp4'))).toEqual(UNREADABLE);
        expect(await headers.video(dir.join('notes.mov'))).toEqual(UNREADABLE);
        expect(await headers.video(dir.path)).toEqual(UNREADABLE);
        expect(await headers.video(dir.join('gone.mov'))).toEqual(UNREADABLE);
    });

    it('reads a 2 GB sparse file through its box headers only', async () => {
        const path = writeSparseMp4(dir.join('long take.mp4'), 2 ** 31);
        expect(statSync(path).size).toBeGreaterThan(2 ** 31);
        expect(await headers.video(path)).toEqual({ format: 'mp4', seconds: 30, width: 1080, height: 1920, orientation: 'vertical' });
    });

    it('caches by real path, size and modification time, in memory only', async () => {
        const path = writeMp4(dir.join('take.mp4'));
        let reads = 0;
        const counting: VideoHeaders = {
            video: (target: string): Promise<VideoHeader> => {
                reads += 1;
                return headers.video(target);
            },
        };
        const cached = new CachedVideoHeaders(counting, new NodeFileSystem(), 2);
        await cached.video(path);
        await cached.video(path);
        expect(reads).toBe(1);
        utimesSync(path, new Date('2027-01-01T00:00:00Z'), new Date('2027-01-01T00:00:00Z'));
        await cached.video(path);
        expect(reads).toBe(2);
        truncateSync(path, 20);
        expect(await cached.video(path)).toEqual(UNREADABLE);
        expect(reads).toBe(3);
        expect(await cached.video(dir.join('gone.mp4'))).toEqual(UNREADABLE);
        expect(reads).toBe(3);
    });
});
