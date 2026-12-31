import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Envelope } from '../../../../src/contract/envelope';
import type { Instant } from '../../../../src/main/Shared/Domain/Instant';
import { NotFound } from '../../../../src/main/Shared/Domain/Exception/NotFound';
import type { AnyChannel } from '../../../../src/main/Shared/Presentation/Ipc/Channel';
import { CommandQueue } from '../../../../src/main/Shared/Presentation/Ipc/CommandQueue';
import { defineChannel } from '../../../../src/main/Shared/Presentation/Ipc/defineChannel';
import { Dispatcher, type IpcRegistrar } from '../../../../src/main/Shared/Presentation/Ipc/Dispatcher';
import { ErrorMapper } from '../../../../src/main/Shared/Presentation/Ipc/ErrorMapper';
import { choice, object, title } from '../../../../src/main/Shared/Presentation/Ipc/Payload';
import type { GuardedEvent } from '../../../../src/main/Shared/Presentation/Ipc/SenderGuard';
import { FrozenClock } from '../../../support/FrozenClock';
import { RecordingLogger } from '../../../support/RecordingLogger';
import { TestKernel, TRUSTED_EVENT } from '../../../support/TestKernel';

class FakeRegistrar implements IpcRegistrar<GuardedEvent> {
    readonly handlers = new Map<string, (event: GuardedEvent, payload: unknown) => Promise<Envelope<unknown>>>();

    handle(channel: string, listener: (event: GuardedEvent, payload: unknown) => Promise<Envelope<unknown>>): void {
        if (this.handlers.has(channel)) {
            throw new Error(`Second handler for ${channel}`);
        }
        this.handlers.set(channel, listener);
    }

    call(channel: string, payload: unknown): Promise<Envelope<unknown>> {
        const handler = this.handlers.get(channel);
        if (handler === undefined) {
            throw new Error(`No handler for ${channel}`);
        }
        return handler(TRUSTED_EVENT, payload);
    }
}

class RecordingChanges {
    readonly noted: Instant[] = [];

    noteChange(now: Instant): void {
        this.noted.push(now);
    }
}

describe('Dispatcher', () => {
    let logger: RecordingLogger;
    let changes: RecordingChanges;
    let trusted: boolean;
    let registrar: FakeRegistrar;
    let order: string[];

    const channels = (): AnyChannel[] => [
        defineChannel({
            name: 'choose-language',
            schema: object({ language: v.nullable(choice(['en', 'fr'])) }),
            run: async (input) => {
                order.push(`start ${String(input.language)}`);
                await new Promise((resolve) => setTimeout(resolve, input.language === 'fr' ? 30 : 0));
                order.push(`end ${String(input.language)}`);
                if (input.language === null) {
                    throw new Error('database exploded');
                }
                return {
                    language: input.language,
                    languageSetting: input.language,
                    appearance: 'system',
                    onboarded: false,
                    appVersion: '0.1.0',
                    bootNotice: null,
                };
            },
        }),
        defineChannel({
            name: 'choose-appearance',
            schema: object({ appearance: choice(['system', 'light', 'dark']) }),
            notesChange: false,
            run: (input) => ({
                language: 'en',
                languageSetting: null,
                appearance: input.appearance,
                onboarded: false,
                appVersion: '0.1.0',
                bootNotice: null,
            }),
        }),
        defineChannel({
            name: 'open-external',
            schema: object({ url: title(20) }),
            run: () => {
                throw new NotFound('release', '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F');
            },
        }),
    ];

    let fills: number;

    beforeEach(() => {
        fills = 0;
        logger = new RecordingLogger();
        changes = new RecordingChanges();
        trusted = true;
        order = [];
        registrar = new FakeRegistrar();
        const dispatcher = new Dispatcher(
            { trusted: () => trusted },
            new CommandQueue(),
            new ErrorMapper(logger),
            changes,
            new FrozenClock(),
            () => {
                fills += 1;
            },
        );
        dispatcher.registerAll(registrar, channels());
    });

    it('wraps data in an ok envelope', async () => {
        expect(await registrar.call('choose-appearance', { appearance: 'dark' })).toMatchObject({ ok: true, data: { appearance: 'dark' } });
    });

    it('maps domain exceptions to their key and params', async () => {
        expect(await registrar.call('open-external', { url: 'x' })).toEqual({
            ok: false,
            error: { type: 'shared.not_found.release', params: { id: '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F' }, violations: [] },
        });
    });

    it('maps payload problems to validation violations with dot paths, refusing unknown keys', async () => {
        expect(await registrar.call('choose-appearance', { appearance: 'sepia', path: '/Users/louis/Music' })).toEqual({
            ok: false,
            error: {
                type: 'validation',
                params: {},
                violations: [
                    { path: 'appearance', key: 'invalid_choice' },
                    { path: 'path', key: 'unexpected_field' },
                ],
            },
        });
        expect(await registrar.call('open-external', { url: 'x'.repeat(21) })).toEqual({
            ok: false,
            error: { type: 'validation', params: {}, violations: [{ path: 'url', key: 'too_long' }] },
        });
    });

    it('refuses untrusted senders with an empty forbidden error', async () => {
        trusted = false;
        expect(await registrar.call('choose-appearance', { appearance: 'dark' })).toEqual({
            ok: false,
            error: { type: 'shared.forbidden', params: {}, violations: [] },
        });
        expect(changes.noted).toEqual([]);
    });

    it('logs unexpected errors and hides them behind shared.unexpected', async () => {
        expect(await registrar.call('choose-language', { language: null })).toEqual({
            ok: false,
            error: { type: 'shared.unexpected', params: {}, violations: [] },
        });
        expect(logger.errors).toHaveLength(1);
        expect(logger.errors[0]?.message).toBe('Channel choose-language failed');
        expect(String(logger.errors[0]?.error)).toContain('database exploded');
    });

    it('runs commands one at a time, in order', async () => {
        await Promise.all([registrar.call('choose-language', { language: 'fr' }), registrar.call('choose-language', { language: 'en' })]);
        expect(order).toEqual(['start fr', 'end fr', 'start en', 'end en']);
    });

    it('notes a change only after a successful command that notes changes', async () => {
        await registrar.call('choose-language', { language: 'en' });
        expect(changes.noted).toHaveLength(1);
        await registrar.call('choose-language', { language: null });
        await registrar.call('choose-language', { language: 'de' });
        await registrar.call('choose-appearance', { appearance: 'dark' });
        await registrar.call('open-external', { url: 'x' });
        expect(changes.noted).toHaveLength(1);
    });

    it('fills the plan after each successful command, never after a query or a failure', async () => {
        await registrar.call('choose-language', { language: 'en' });
        expect(fills).toBe(1);
        await registrar.call('choose-language', { language: 'de' });
        await registrar.call('open-external', { url: 'x' });
        expect(fills).toBe(1);
    });
});

describe('Kernel channels', () => {
    let app: TestKernel;

    beforeEach(() => {
        app = TestKernel.boot();
    });

    afterEach(() => {
        app.close();
    });

    it('opens only https links in the browser', async () => {
        expect(await app.invoke('open-external', { url: 'https://opensource.org/license/mit' })).toEqual({ ok: true, data: null });
        expect(app.native.shell.urls).toEqual(['https://opensource.org/license/mit']);
        expect((await app.invoke('open-external', { url: 'file:///etc/passwd' })).ok).toBe(false);
        expect((await app.invoke('open-external', { url: 'javascript:alert(1)' })).ok).toBe(false);
        expect(app.native.shell.urls).toHaveLength(1);
    });

    it('opens the bundled licences by name, never by path', async () => {
        expect(await app.invoke('open-licences', { which: 'chromium' })).toEqual({ ok: true, data: null });
        expect(app.native.shell.opened).toEqual([app.dir.join('licenses', 'LICENSES.chromium.html')]);
        expect((await app.invoke('open-licences', { which: '/etc/passwd' })).ok).toBe(false);
        expect((await app.invoke('open-licences', { which: 'electron', path: '/etc/passwd' })).ok).toBe(false);
    });

    it('shows a native context menu built from known ids and returns the chosen one', async () => {
        app.native.contextMenu.answer('delete-release');
        const items = [
            { id: 'open', label: 'Open', enabled: true, separator: false },
            { id: 'separator', label: '', enabled: true, separator: true },
            { id: 'delete-release', label: '  Delete release…  ', enabled: true, separator: false },
        ];
        expect(await app.invoke('show-context-menu', { items })).toEqual({ ok: true, data: { chosen: 'delete-release' } });
        expect(app.native.contextMenu.shown).toEqual([
            [
                { id: 'open', label: 'Open', enabled: true, separator: false },
                { id: 'separator', label: '', enabled: true, separator: true },
                { id: 'delete-release', label: 'Delete release…', enabled: true, separator: false },
            ],
        ]);
        expect(await app.invoke('show-context-menu', { items: [items[0]] })).toEqual({ ok: true, data: { chosen: null } });
    });

    it('refuses context menus with unknown ids, long labels or too many items', async () => {
        const item = { id: 'open', label: 'Open', enabled: true, separator: false };
        for (const items of [
            [{ ...item, id: 'rm -rf' }],
            [{ ...item, label: 'x'.repeat(81) }],
            [{ ...item, path: '/etc/passwd' }],
            Array.from({ length: 25 }, () => item),
        ]) {
            expect(await app.invoke('show-context-menu', { items })).toMatchObject({ ok: false, error: { type: 'validation' } });
        }
        expect(app.native.contextMenu.shown).toHaveLength(0);
    });

    it('enables File › Link Files… only for the pages that link files, and changes no data', async () => {
        expect(await app.invoke('set-page-context', { linkFiles: true })).toEqual({ ok: true, data: null });
        expect(await app.invoke('set-page-context', { linkFiles: false })).toEqual({ ok: true, data: null });
        expect(await app.invoke('set-page-context', { linkFiles: 'yes' })).toMatchObject({ ok: false, error: { type: 'validation' } });
        expect(await app.invoke('set-page-context', { linkFiles: true, page: '/songs' })).toMatchObject({
            ok: false,
            error: { type: 'validation' },
        });
        expect(app.native.menu.linkFiles).toEqual([true, false]);
    });
});
