import { describe, expect, it } from 'vitest';
import { SenderGuard, type GuardedEvent } from '../../../../src/main/Shared/Presentation/Ipc/SenderGuard';

const mainFrame = { url: 'app://renderer/index.html#/settings' };
const contents = { mainFrame };
const event = (overrides: Partial<{ senderFrame: { url: string } | null; sender: { mainFrame: unknown } }> = {}): GuardedEvent => ({
    sender: contents,
    senderFrame: mainFrame,
    ...overrides,
});

describe('SenderGuard', () => {
    const guard = new SenderGuard(() => contents, ['app://renderer/']);

    it('trusts the top frame of the main window on app://renderer/', () => {
        expect(guard.trusted(event())).toBe(true);
    });

    it('refuses a missing or child frame', () => {
        expect(guard.trusted(event({ senderFrame: null }))).toBe(false);
        expect(guard.trusted(event({ senderFrame: { url: 'app://renderer/index.html' } }))).toBe(false);
    });

    it('refuses another origin', () => {
        const evil = { url: 'https://example.com/' };
        expect(guard.trusted({ sender: { mainFrame: evil }, senderFrame: evil })).toBe(false);
    });

    it('refuses another web contents', () => {
        const other = { mainFrame };
        expect(guard.trusted({ sender: other, senderFrame: mainFrame })).toBe(false);
        expect(new SenderGuard(() => null, ['app://renderer/']).trusted(event())).toBe(false);
    });

    it('trusts the dev server only when it is configured', () => {
        const devFrame = { url: 'http://localhost:5173/#/next' };
        const devContents = { mainFrame: devFrame };
        expect(new SenderGuard(() => devContents, ['app://renderer/']).trusted({ sender: devContents, senderFrame: devFrame })).toBe(false);
        expect(
            new SenderGuard(() => devContents, ['app://renderer/', 'http://localhost:5173']).trusted({
                sender: devContents,
                senderFrame: devFrame,
            }),
        ).toBe(true);
    });
});
