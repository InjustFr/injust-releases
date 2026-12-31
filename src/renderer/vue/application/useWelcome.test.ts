import { describe, expect, it } from 'vitest';
import { inSetup } from '../testing/inSetup';
import { installApi } from './useApi';
import { useWelcome } from './useWelcome';

const suggested = (name: string) => ({ name, path: `/home/${name}`, displayPath: `~/${name}` });

describe('useWelcome', () => {
    it('adds the other folders, shows the refusal under its row and does not complete the onboarding', async () => {
        const sent: [string, unknown][] = [];
        installApi(
            {
                invoke: ((channel: string, request: { path?: string }) => {
                    sent.push([channel, request]);
                    if (channel === 'add-library-root' && request.path === '/home/Music') {
                        return Promise.resolve({ ok: false, error: { type: 'root.gone', params: {}, violations: [] } });
                    }
                    const library = { roots: [], suggestedRoots: [suggested('Music'), suggested('Masters')] };
                    return Promise.resolve({ ok: true, data: channel === 'show-library' ? library : null });
                }) as never,
            },
            { t: () => 'Refused', te: () => true, day: (iso) => iso },
        );
        const welcome = await inSetup(() => useWelcome());
        await new Promise((resolve) => setTimeout(resolve));

        await welcome.start();

        expect(sent.filter(([channel]) => channel === 'add-library-root').map(([, request]) => request)).toEqual([
            { path: '/home/Music', name: 'Music' },
            { path: '/home/Masters', name: 'Masters' },
        ]);
        expect([...welcome.errors]).toEqual([['/home/Music', 'Refused']]);
        expect(sent.map(([channel]) => channel)).not.toContain('complete-onboarding');
        expect(welcome.starting.value).toBe(false);
    });
});
