import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioDevice } from './audioDevice';

class FakeAudio extends EventTarget {
    static last: FakeAudio;
    private url: string | null = null;

    constructor() {
        super();
        FakeAudio.last = this;
    }

    set src(url: string) {
        this.url = url;
    }

    getAttribute(): string | null {
        return this.url;
    }

    removeAttribute(): void {
        this.url = null;
    }

    pause = vi.fn();
    load = vi.fn();
}

afterEach(() => vi.unstubAllGlobals());

describe('createAudioDevice', () => {
    it('reports the error of a loaded slot, not the one caused by unloading it', () => {
        vi.stubGlobal('Audio', FakeAudio);
        vi.stubGlobal(
            'AudioContext',
            vi.fn(function () {
                throw new Error('no audio');
            }),
        );
        const seen: string[] = [];
        const device = createAudioDevice((slot, event) => seen.push(`${slot} ${event}`));

        device.load('A', 'injust-media://track');
        FakeAudio.last.dispatchEvent(new Event('error'));
        device.unload('A');
        FakeAudio.last.dispatchEvent(new Event('error'));

        expect(seen).toEqual(['A error']);
    });
});
