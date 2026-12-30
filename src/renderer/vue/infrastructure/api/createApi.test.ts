import { effectScope, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import type { ChannelName } from '../../../../contract/channels';
import type { Envelope, ErrorView } from '../../../../contract/envelope';
import type { SessionView } from '../../../../contract/views';
import { ApiError } from '../../domain/errors/ApiError';
import { createApi } from './createApi';

const session = (overrides: Partial<SessionView> = {}): SessionView => ({
    language: 'en',
    languageSetting: null,
    appearance: 'system',
    onboarded: false,
    appVersion: '0.1.0',
    bootNotice: null,
    ...overrides,
});

class FakeBridge {
    readonly calls: { channel: ChannelName; request: unknown }[] = [];
    readonly answers = new Map<ChannelName, () => Envelope<unknown> | Promise<Envelope<unknown>>>();

    invoke(channel: ChannelName, request: unknown): Promise<Envelope<never>> {
        this.calls.push({ channel, request });
        const answer = this.answers.get(channel);
        if (answer === undefined) {
            return Promise.reject(new Error(`No answer for ${channel}`));
        }
        return Promise.resolve(answer()) as Promise<Envelope<never>>;
    }

    count(channel: ChannelName): number {
        return this.calls.filter((call) => call.channel === channel).length;
    }
}

const translate = (error: ErrorView): string => `translated ${error.type}`;

describe('createApi', () => {
    it('follows queries and re-runs them after a successful command', async () => {
        const bridge = new FakeBridge();
        let appearance: SessionView['appearance'] = 'system';
        bridge.answers.set('show-session', () => ({ ok: true, data: session({ appearance }) }));
        bridge.answers.set('choose-appearance', () => {
            appearance = 'dark';
            return { ok: true, data: session({ appearance }) };
        });
        const api = createApi(bridge, translate);
        const target = ref<SessionView | null>(null);

        await api.load('show-session', {}, target);
        expect(target.value?.appearance).toBe('system');

        await api.change('choose-appearance', { appearance: 'dark' });
        expect(target.value?.appearance).toBe('dark');
        expect(bridge.count('show-session')).toBe(2);
    });

    it('does not re-run followed queries after a failed command', async () => {
        const bridge = new FakeBridge();
        bridge.answers.set('show-session', () => ({ ok: true, data: session() }));
        bridge.answers.set('choose-language', () => ({
            ok: false,
            error: { type: 'validation', params: {}, violations: [{ path: 'language', key: 'invalid_choice' }] },
        }));
        const api = createApi(bridge, translate);
        await api.load('show-session', {}, ref<SessionView | null>(null));

        const failure = await api.change('choose-language', { language: 'en' }).catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(ApiError);
        expect((failure as ApiError).message).toBe('translated validation');
        expect((failure as ApiError).fieldErrors).toEqual({ language: 'invalid_choice' });
        expect(bridge.count('show-session')).toBe(1);
    });

    it('drops a slow query result that started before a write', async () => {
        const bridge = new FakeBridge();
        let release: (envelope: Envelope<unknown>) => void = () => undefined;
        let first = true;
        bridge.answers.set('show-session', () => {
            if (first) {
                first = false;
                return new Promise<Envelope<unknown>>((resolve) => {
                    release = resolve;
                });
            }
            return { ok: true, data: session({ appearance: 'dark' }) };
        });
        bridge.answers.set('choose-appearance', () => ({ ok: true, data: session({ appearance: 'dark' }) }));
        const api = createApi(bridge, translate);
        const target = ref<SessionView | null>(null);

        const slow = api.load('show-session', {}, target);
        await api.change('choose-appearance', { appearance: 'dark' });
        release({ ok: true, data: session({ appearance: 'light' }) });
        await slow;

        expect(target.value?.appearance).toBe('dark');
    });

    it('deduplicates identical queries in flight', async () => {
        const bridge = new FakeBridge();
        bridge.answers.set('show-session', () => ({ ok: true, data: session() }));
        const api = createApi(bridge, translate);
        const first = ref<SessionView | null>(null);
        const second = ref<SessionView | null>(null);
        await Promise.all([api.load('show-session', {}, first), api.load('show-session', {}, second)]);
        expect(bridge.count('show-session')).toBe(1);
        expect(second.value).toEqual(session());
    });

    it('never follows a get', async () => {
        const bridge = new FakeBridge();
        bridge.answers.set('show-settings', () => ({ ok: true, data: { ...session(), systemLanguage: 'en' } }));
        bridge.answers.set('choose-language', () => ({ ok: true, data: session() }));
        const api = createApi(bridge, translate);
        await api.get('show-settings', {});
        await api.change('choose-language', { language: null });
        expect(bridge.count('show-settings')).toBe(1);
        expect(api.followedKeys()).toEqual([]);
    });

    it('publishes a failed re-run to its follower', async () => {
        const bridge = new FakeBridge();
        let gone = false;
        bridge.answers.set('show-session', () =>
            gone ? { ok: false, error: { type: 'shared.not_found.release', params: {}, violations: [] } } : { ok: true, data: session() },
        );
        bridge.answers.set('choose-language', () => {
            gone = true;
            return { ok: true, data: session() };
        });
        const api = createApi(bridge, translate);
        const failures: ApiError[] = [];
        await api.load('show-session', {}, ref<SessionView | null>(null), (error) => failures.push(error));
        await api.change('choose-language', { language: null });
        expect(failures.map((failure) => failure.isNotFound())).toEqual([true]);
    });

    it('stops following when the owning scope is disposed', async () => {
        const bridge = new FakeBridge();
        bridge.answers.set('show-session', () => ({ ok: true, data: session() }));
        const api = createApi(bridge, translate);
        const scope = effectScope();
        await scope.run(() => api.load('show-session', {}, ref<SessionView | null>(null)));
        expect(api.followedKeys()).toEqual(['show-session {}']);
        scope.stop();
        expect(api.followedKeys()).toEqual([]);
    });

    it('sends plain copies of reactive requests', async () => {
        const bridge = new FakeBridge();
        bridge.answers.set('choose-language', () => ({ ok: true, data: session() }));
        const api = createApi(bridge, translate);
        const request = ref({ language: 'fr' as const });
        await api.change('choose-language', request.value);
        expect(bridge.calls[0]?.request).toEqual({ language: 'fr' });
        expect(bridge.calls[0]?.request).not.toBe(request.value);
    });
});
