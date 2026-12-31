import { symlinkSync, writeFileSync } from 'node:fs';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { StatsFileContents } from '../../../../src/main/Stats/Application/StatsFileReader';
import { DomainException } from '../../../../src/main/Shared/Domain/Exception/DomainException';
import { NodeStatsFileReader } from '../../../../src/main/Stats/Infrastructure/Files/NodeStatsFileReader';
import { SAMPLE, sampleBytes, samplePath, samplesFingerprint, zipOf } from '../../../support/StatsFixtures';
import { createTempDir, type TempDir } from '../../../support/TempDir';

const BEFORE = samplesFingerprint();

const describeRefusal = (error: DomainException): string => `${error.key} ${JSON.stringify(error.params)}`;

const refusal = async (run: () => Promise<StatsFileContents>): Promise<string> => {
    try {
        const refused = (await run()).entries.flatMap((entry) => (entry.refusal === null ? [] : [describeRefusal(entry.refusal)]));
        return refused.length === 0 ? 'read' : refused.join('; ');
    } catch (error) {
        if (error instanceof DomainException) {
            return describeRefusal(error);
        }
        throw error;
    }
};

describe('NodeStatsFileReader (N1, read only)', () => {
    let dir: TempDir;
    const reader = new NodeStatsFileReader();

    beforeEach(() => {
        dir = createTempDir();
    });

    afterEach(() => {
        dir.dispose();
    });

    afterAll(() => {
        expect(samplesFingerprint()).toEqual(BEFORE);
    });

    it('reads a plain CSV as one entry with its SHA-256 and decoded text', async () => {
        const contents = await reader.read(samplePath(SAMPLE.songs28));
        expect(contents.name).toBe('ExampleArtist-songs-28day.csv');
        expect(contents.entries).toHaveLength(1);
        expect(contents.entries[0]).toMatchObject({ name: null, encodingNote: null });
        expect(contents.entries[0]?.sha256).toMatch(/^[0-9a-f]{64}$/u);
        expect(contents.entries[0]?.text.startsWith('song,listeners')).toBe(true);
    });

    it('reads a TikTok zip in memory: one entry per CSV or TXT, skipping folders, Mac metadata and other files', async () => {
        const path = dir.join('TikTok.zip');
        writeFileSync(
            path,
            zipOf([
                { name: 'Content.csv', data: sampleBytes(SAMPLE.tiktokContent) },
                { name: 'Overview.csv', data: sampleBytes(SAMPLE.tiktokOverview), method: 0 },
                { name: '__MACOSX/._Content.csv', data: Buffer.from('x') },
                { name: 'Followers.xlsx', data: Buffer.from('x') },
                { name: 'notes/', data: Buffer.alloc(0), method: 0 },
            ]),
        );
        const contents = await reader.read(path);
        expect(contents.entries.map((entry) => entry.name)).toEqual(['Content.csv', 'Overview.csv']);
        expect(contents.entries[0]?.text.includes('Video link')).toBe(true);
    });

    it.each([
        ['damaged.zip', zipOf([{ name: 'a.csv', data: Buffer.from('date,streams\n'), corrupt: true }]), 'stats.unreadable.damaged_zip'],
        ['locked.zip', zipOf([{ name: 'a.csv', data: Buffer.from('date,streams\n'), flags: 1 }]), 'stats.unreadable.encrypted_zip'],
        ['deflate64.zip', zipOf([{ name: 'a.csv', data: Buffer.from('date,streams\n'), method: 9 }]), 'stats.unreadable.compression'],
        ['truncated.zip', zipOf([{ name: 'a.csv', data: Buffer.from('date,streams\n') }]).subarray(0, 40), 'stats.unreadable.damaged_zip'],
        ['empty.csv', Buffer.alloc(0), 'stats.unreadable.empty'],
        ['nothing.zip', zipOf([{ name: 'a.pdf', data: Buffer.from('x') }]), 'stats.unreadable.empty'],
    ])('refuses %s with its reason', async (name, bytes, key) => {
        const path = dir.join(name);
        writeFileSync(path, bytes);
        expect(await refusal(() => reader.read(path))).toBe(`${key} {"name":"${name}"}`);
    });

    it('refuses a zip entry it cannot read alone, keeping the readable entries next to it', async () => {
        const path = dir.join('TikTok.zip');
        writeFileSync(
            path,
            zipOf([
                { name: 'Content.csv', data: sampleBytes(SAMPLE.tiktokContent), method: 0 },
                { name: 'Overview.csv', data: Buffer.from('date,streams\n'), method: 12 },
                { name: 'Locked.csv', data: Buffer.from('date,streams\n'), flags: 1 },
                { name: 'Broken.csv', data: Buffer.from('date,streams\n'), corrupt: true },
                { name: `${'a'.repeat(252)}.csv`, data: Buffer.from('date,streams\n') },
            ]),
        );
        const contents = await reader.read(path);
        expect(contents.entries.map((entry) => [(entry.name ?? '').slice(0, 12), entry.refusal?.key ?? null])).toEqual([
            ['Content.csv', null],
            ['Overview.csv', 'stats.unreadable.compression'],
            ['Locked.csv', 'stats.unreadable.encrypted_zip'],
            ['Broken.csv', 'stats.unreadable.damaged_zip'],
            ['aaaaaaaaaaaa', 'stats.unreadable.long_name'],
        ]);
        expect(contents.entries[0]?.text.includes('Video link')).toBe(true);
    });

    it('refuses TikTok’s XLSX, by name or by its workbook inside a zip', async () => {
        const named = dir.join('Content.xlsx');
        writeFileSync(named, zipOf([{ name: 'a.csv', data: Buffer.from('x') }]));
        expect(await refusal(() => reader.read(named))).toBe('stats.not_imported.xlsx {}');
        const workbook = dir.join('export');
        writeFileSync(
            workbook,
            zipOf([
                { name: '[Content_Types].xml', data: Buffer.from('x') },
                { name: 'xl/workbook.xml', data: Buffer.from('x') },
            ]),
        );
        expect(await refusal(() => reader.read(workbook))).toBe('stats.not_imported.xlsx {}');
        const zipped = dir.join('TikTok.zip');
        writeFileSync(zipped, zipOf([{ name: 'Content.xlsx', data: Buffer.from('x') }]));
        expect(await refusal(() => reader.read(zipped))).toBe('stats.not_imported.xlsx {}');
    });

    it('refuses a zip of more than 100 files, and a missing file', async () => {
        const path = dir.join('many.zip');
        writeFileSync(path, zipOf(Array.from({ length: 101 }, (_, index) => ({ name: `${String(index)}.csv`, data: Buffer.from('x') }))));
        expect(await refusal(() => reader.read(path))).toBe('stats.too_large {"name":"many.zip"}');
        expect(await refusal(() => reader.read(dir.join('gone.csv')))).toBe('stats.unreadable.missing {"name":"gone.csv"}');
        expect(await refusal(() => reader.read(dir.path))).toMatch(/^stats\.unreadable\.missing/u);
    });

    it('refuses a file over 20 MB before reading it', async () => {
        const path = dir.join('big.csv');
        writeFileSync(path, Buffer.alloc(20 * 1024 * 1024 + 1, 0x41));
        expect(await refusal(() => reader.read(path))).toBe('stats.too_large {"name":"big.csv"}');
    });

    it('refuses a zip entry over 20 MB unpacked, and a file over the bytes left to the selection', async () => {
        const zip = dir.join('big.zip');
        writeFileSync(zip, zipOf([{ name: 'a.csv', data: Buffer.alloc(20 * 1024 * 1024 + 1, 0x41) }]));
        expect(await refusal(() => reader.read(zip))).toBe('stats.too_large {"name":"big.zip"}');
        const small = dir.join('small.zip');
        writeFileSync(small, zipOf([{ name: 'a.csv', data: Buffer.from('date,streams\n') }]));
        expect(await refusal(() => reader.read(small, 12))).toBe('stats.too_large {"name":"small.zip"}');
        expect((await reader.read(small, 13)).bytes).toBe(13);
        expect(await refusal(() => reader.read(samplePath(SAMPLE.songs28), 10))).toBe(
            'stats.too_large {"name":"ExampleArtist-songs-28day.csv"}',
        );
    });

    it('follows a symlink to read the real file', async () => {
        const link = dir.join('link.csv');
        symlinkSync(samplePath(SAMPLE.songs28), link);
        expect((await reader.read(link)).entries[0]?.text.startsWith('song,')).toBe(true);
    });
});
