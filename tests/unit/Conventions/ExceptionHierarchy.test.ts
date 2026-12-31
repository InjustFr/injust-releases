import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MAIN = new URL('../../../src/main/', import.meta.url).pathname;

const BASES: Readonly<Record<string, readonly string[]>> = {
    Catalog: ['InvalidRelease'],
    Studio: ['InvalidSong'],
    Planning: ['InvalidPlan'],
    Library: ['InvalidFileLink', 'InvalidLibraryRoot'],
    Preferences: ['InvalidPreferences'],
    Data: ['InvalidExport'],
    Publishing: ['InvalidPost', 'InvalidPromotion', 'InvalidClip', 'InvalidShoot', 'InvalidSeries'],
    Tasks: ['InvalidTaskSharing'],
    Stats: ['InvalidStatsFile', 'InvalidStatMatch', 'InvalidStatsConnection'],
    Credits: ['InvalidContributor', 'InvalidSongCredits'],
};

describe('domain exceptions (spec §3.4)', () => {
    it.each(Object.entries(BASES))('%s exceptions extend an abstract per aggregate, which extends DomainException', (context, bases) => {
        const folder = join(MAIN, context, 'Domain', 'Exception');
        const files = readdirSync(folder).filter((name) => name.endsWith('.ts'));
        expect(files.length).toBeGreaterThan(bases.length);
        for (const file of files) {
            const source = readFileSync(join(folder, file), 'utf8');
            const name = file.replace(/\.ts$/u, '');
            const parent = /class \w+ extends (\w+)/u.exec(source)?.[1];
            if (bases.includes(name)) {
                expect(source, file).toContain(`export abstract class ${name} extends DomainException`);
            } else {
                expect(bases, file).toContain(parent);
            }
        }
    });
});
