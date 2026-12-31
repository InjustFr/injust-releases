import { afterEach, describe, expect, it } from 'vitest';
import { createTempDir } from '../../../support/TempDir';
import { TestKernel } from '../../../support/TestKernel';
import { LATEST_SCHEMA_VERSION } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';

describe('Preferences use cases', () => {
    let app: TestKernel | null = null;

    afterEach(() => {
        app?.close();
        app = null;
    });

    it('show-session follows the system language until one is chosen', async () => {
        app = TestKernel.boot({ systemLanguages: ['fr-FR', 'en-GB'] });
        expect(await app.data('show-session', {})).toEqual({
            language: 'fr',
            languageSetting: null,
            appearance: 'system',
            onboarded: false,
            appVersion: '0.1.0',
            bootNotice: null,
        });
    });

    it('choose-language stores the language and rebuilds the menu in it', async () => {
        app = TestKernel.boot({ systemLanguages: ['en-GB'] });
        const session = await app.data('choose-language', { language: 'fr' });
        expect(session.language).toBe('fr');
        expect(session.languageSetting).toBe('fr');
        expect(app.native.menu.languages).toEqual(['fr']);

        const following = await app.data('choose-language', { language: null });
        expect(following.language).toBe('en');
        expect(following.languageSetting).toBeNull();
        expect(app.native.menu.languages).toEqual(['fr', 'en']);
    });

    it('choose-appearance stores the appearance and applies it to the native theme', async () => {
        app = TestKernel.boot();
        const session = await app.data('choose-appearance', { appearance: 'dark' });
        expect(session.appearance).toBe('dark');
        expect(app.native.appearance.applied).toEqual(['dark']);
        expect((await app.data('show-session', {})).appearance).toBe('dark');
    });

    it('complete-onboarding marks the first run done once, and it stays done across restarts', async () => {
        const data = createTempDir();
        try {
            const first = TestKernel.boot({ userDataDir: data.path });
            expect((await first.data('complete-onboarding', {})).onboarded).toBe(true);
            expect((await first.data('complete-onboarding', {})).onboarded).toBe(true);
            first.close();
            app = TestKernel.boot({ userDataDir: data.path });
            expect((await app.data('show-session', {})).onboarded).toBe(true);
            expect(await app.invoke('complete-onboarding', { language: 'fr' })).toMatchObject({ ok: false, error: { type: 'validation' } });
        } finally {
            app?.close();
            app = null;
            data.dispose();
        }
    });

    it('refuses unknown languages and appearances', async () => {
        app = TestKernel.boot();
        expect(await app.invoke('choose-language', { language: 'de' })).toEqual({
            ok: false,
            error: { type: 'validation', params: {}, violations: [{ path: 'language', key: 'invalid_choice' }] },
        });
        expect(await app.invoke('choose-appearance', { appearance: 'sepia' })).toEqual({
            ok: false,
            error: { type: 'validation', params: {}, violations: [{ path: 'appearance', key: 'invalid_choice' }] },
        });
        expect(app.native.appearance.applied).toEqual([]);
    });

    it('show-settings describes the database, the backups and the versions', async () => {
        app = TestKernel.boot({ systemLanguages: ['fr-CA'] });
        await app.data('choose-language', { language: 'en' });
        const settings = await app.data('show-settings', {});
        expect(settings.language).toBe('en');
        expect(settings.systemLanguage).toBe('fr');
        expect(settings.backup).toEqual({
            enabled: false,
            folder: null,
            displayFolder: null,
            lastBackupAt: null,
            lastError: null,
            nextFileName: 'injust-releases-2026-10-08.json',
        });
        expect(settings.database.path).toBe(app.dir.join('userData', 'injust-releases.sqlite'));
        expect(settings.database.schemaVersion).toBe(LATEST_SCHEMA_VERSION);
        expect(settings.database.sizeBytes).toBeGreaterThan(0);
        expect(settings.versions).toEqual({
            app: '0.1.0',
            electron: '44.7.0',
            chrome: '152.0.7977.130',
            node: '24.21.0',
            sqlite: '3.53.4',
        });
        expect(settings.dataFolder).toBe(app.dir.join('userData'));
    });

    it('keeps the preferences across restarts', async () => {
        const data = createTempDir();
        try {
            const first = TestKernel.boot({ userDataDir: data.path });
            await first.data('choose-appearance', { appearance: 'light' });
            await first.data('choose-language', { language: 'fr' });
            first.close();
            app = TestKernel.boot({ userDataDir: data.path });
            const session = await app.data('show-session', {});
            expect(session.appearance).toBe('light');
            expect(session.languageSetting).toBe('fr');
        } finally {
            app?.close();
            app = null;
            data.dispose();
        }
    });
});
