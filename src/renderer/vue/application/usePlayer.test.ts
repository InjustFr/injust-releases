import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioDevice, DeckEvent } from '../infrastructure/player/audioDevice';
import type { Slot } from '../domain/player/loudness';
import { usePlayer, type Loaded } from './usePlayer';

const fake = vi.hoisted(() => ({
    emit: undefined as unknown as (slot: Slot, event: DeckEvent) => void,
    urls: new Map<string, string>(),
    positions: new Map<string, number>(),
    levels: new Map<string, number>(),
    playing: new Set<string>(),
    measured: [] as string[],
    refuseMeasure: false,
}));

vi.mock('../infrastructure/player/audioDevice', () => ({
    createAudioDevice: (on: (slot: Slot, event: DeckEvent) => void): AudioDevice => {
        fake.emit = on;
        return {
            load: (slot, url) => {
                fake.urls.set(slot, url);
                fake.positions.set(slot, 0);
            },
            unload: (slot) => {
                fake.urls.delete(slot);
                fake.playing.delete(slot);
            },
            wake: () => null,
            play: (slot) => {
                fake.playing.add(slot);
                return Promise.resolve();
            },
            pause: (slot) => {
                fake.playing.delete(slot);
            },
            position: (slot) => fake.positions.get(slot) ?? null,
            duration: () => 100,
            seek: (slot, seconds) => {
                fake.positions.set(slot, seconds);
            },
            seekOnceLoaded: () => undefined,
            setLevel: (slot, level) => {
                fake.levels.set(slot, level);
            },
            measure: (url) => {
                fake.measured.push(url);
                return fake.refuseMeasure ? Promise.reject(new Error('refused')) : Promise.resolve(url.includes('loud') ? 0.5 : 0.25);
            },
        };
    },
}));

const loaded = (id: string, playable = true): Loaded => ({
    title: id,
    link: { id, name: `${id}.wav`, missing: false, playable, previewable: playable },
});

const player = usePlayer();
const state = player.state;

beforeEach(async () => {
    await player.setMatching(false);
    player.stop();
    fake.measured.length = 0;
    fake.refuseMeasure = false;
});

describe('usePlayer', () => {
    it('loads in slot A and follows the device', async () => {
        expect(await player.play(loaded('song'))).toBe(true);
        expect(state).toMatchObject({ active: 'A', loading: true, playing: false });
        fake.emit('A', 'playing');
        fake.positions.set('A', 12);
        fake.emit('A', 'timeupdate');
        fake.emit('A', 'loadedmetadata');
        expect(state).toMatchObject({ loading: false, playing: true, position: 12, duration: 100 });
    });

    it('starts nothing for a file the app cannot play', async () => {
        expect(await player.play(loaded('project', false))).toBe(false);
        expect(fake.playing.size).toBe(0);
        expect(state.slots.A).toBeNull();
    });

    it('switches slot at the same position, playing or paused, with one slot heard', async () => {
        await player.compare(loaded('one'), loaded('two'));
        fake.emit('B', 'playing');
        fake.positions.set('B', 30);
        await player.switchTo('A');
        expect(state).toMatchObject({ active: 'A', position: 30, playing: true });
        expect([...fake.playing]).toEqual(['A']);
        expect(Object.fromEntries(fake.levels)).toEqual({ A: 1, B: 0 });
        player.pause();
        fake.emit('A', 'pause');
        await player.switchTo('B');
        expect(state).toMatchObject({ active: 'B', position: 30, playing: false });
        expect(fake.playing.size).toBe(0);
    });

    it('holds the failed file only when the active slot fails', async () => {
        await player.compare(loaded('one'), loaded('two'));
        fake.emit('B', 'playing');
        fake.emit('A', 'error');
        expect(state).toMatchObject({ failed: null, playing: true });
        fake.emit('B', 'error');
        expect(state).toMatchObject({ playing: false, loading: false, failed: { title: 'two' } });
    });

    it('measures each link once and sets the gains', async () => {
        await player.setMatching(true);
        await player.compare(loaded('loud'), loaded('quiet'));
        await vi.waitFor(() => {
            expect(state.match).not.toBeNull();
        });
        await player.setMatching(true);
        expect(fake.measured).toHaveLength(2);
        expect(fake.levels.get('B')).toBe(state.match?.gains.B);
    });

    it('measures again after a failed measure, with both files still playable', async () => {
        fake.refuseMeasure = true;
        await player.compare(loaded('first'), loaded('second'));
        await player.setMatching(true);
        expect(state).toMatchObject({ match: null, measuring: false });
        expect(state.slots.A).not.toBeNull();
        fake.refuseMeasure = false;
        await player.setMatching(true);
        expect(fake.measured).toHaveLength(4);
        expect(state.match).not.toBeNull();
    });

    it('empties both slots when stopped', async () => {
        await player.compare(loaded('one'), loaded('two'));
        fake.emit('B', 'error');
        player.stop();
        expect(state).toMatchObject({ slots: { A: null, B: null }, position: 0, duration: 0, failed: null, match: null });
        expect(fake.urls.size).toBe(0);
    });
});
