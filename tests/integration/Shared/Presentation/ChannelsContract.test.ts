import { afterEach, beforeEach, describe, expect, expectTypeOf, it } from 'vitest';
import { CHANNELS, type ChannelMap } from '../../../../src/contract/channels';
import { TestKernel } from '../../../support/TestKernel';

describe('channels contract', () => {
    let app: TestKernel;

    beforeEach(() => {
        app = TestKernel.boot();
    });

    afterEach(() => {
        app.close();
    });

    it('declares the same channels at runtime and in the types', () => {
        expectTypeOf<keyof typeof CHANNELS>().toEqualTypeOf<keyof ChannelMap>();
    });

    it('registers every channel exactly once, with its declared kind', () => {
        const registered = app.kernel.channels.map((channel) => channel.name);
        expect(new Set(registered).size).toBe(registered.length);
        expect([...registered].sort()).toEqual(Object.keys(CHANNELS).sort());
        for (const channel of app.kernel.channels) {
            expect(channel.kind).toBe(CHANNELS[channel.name]);
        }
    });

    it('notes changes only for commands, except the backup itself and switching task sharing', () => {
        for (const channel of app.kernel.channels) {
            expect([channel.name, channel.notesChange]).toEqual([
                channel.name,
                channel.kind === 'command' && channel.name !== 'back-up-now' && channel.name !== 'configure-task-sharing',
            ]);
        }
    });
});
