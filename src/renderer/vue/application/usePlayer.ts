import { computed, reactive } from 'vue';
import type { FileLinkView } from '../../../contract/views';
import { mediaUrl } from '../domain/files/mediaUrl';
import { levelMatch, type LevelMatch, type Slot } from '../domain/player/loudness';
import { createAudioDevice, type DeckEvent } from '../infrastructure/player/audioDevice';

export type PlayableLink = Pick<FileLinkView, 'id' | 'name' | 'missing' | 'playable' | 'previewable'> &
    Partial<Pick<FileLinkView, 'kind' | 'version' | 'label' | 'openable'>>;

export interface Loaded {
    link: PlayableLink;
    title: string;
    songId?: string | null;
}

interface PlayerState {
    slots: Record<Slot, Loaded | null>;
    active: Slot;
    playing: boolean;
    loading: boolean;
    position: number;
    duration: number;
    failed: Loaded | null;
    matching: boolean;
    measuring: boolean;
    match: LevelMatch | null;
}

const SKIP_SECONDS = 5;

const state = reactive<PlayerState>({
    slots: { A: null, B: null },
    active: 'A',
    playing: false,
    loading: false,
    position: 0,
    duration: 0,
    failed: null,
    matching: false,
    measuring: false,
    match: null,
});

const loudness = new Map<string, Promise<number>>();
const device = createAudioDevice(handle);

const finiteOrZero = (value: number): number => (Number.isFinite(value) ? value : 0);

function handle(slot: Slot, event: DeckEvent): void {
    if (state.active !== slot) {
        return;
    }
    switch (event) {
        case 'playing':
            state.playing = true;
            state.loading = false;
            break;
        case 'pause':
            state.playing = false;
            break;
        case 'waiting':
            state.loading = true;
            break;
        case 'canplay':
            state.loading = false;
            break;
        case 'ended':
            state.playing = false;
            state.position = 0;
            break;
        case 'timeupdate':
            state.position = device.position(slot) ?? 0;
            break;
        case 'loadedmetadata':
            state.duration = finiteOrZero(device.duration(slot));
            break;
        case 'error':
            state.playing = false;
            state.loading = false;
            state.failed = state.slots[slot];
            break;
    }
}

function levelOf(slot: Slot): number {
    if (slot !== state.active) {
        return 0;
    }
    return state.matching && state.match !== null && state.slots.B !== null ? state.match.gains[slot] : 1;
}

function applyGains(): void {
    for (const slot of ['A', 'B'] as const) {
        device.setLevel(slot, levelOf(slot));
    }
}

function unload(slot: Slot): void {
    device.unload(slot);
    state.slots[slot] = null;
}

function load(slot: Slot, loaded: Loaded): boolean {
    const url = mediaUrl(loaded.link);
    if (url === null) {
        return false;
    }
    state.slots[slot] = { ...loaded, songId: loaded.songId ?? null };
    state.failed = null;
    device.load(slot, url);
    if (slot === state.active) {
        state.position = 0;
        state.duration = 0;
        state.loading = true;
    }
    return true;
}

async function start(slot: Slot): Promise<boolean> {
    const waking = device.wake();
    if (waking !== null) {
        await waking;
    }
    applyGains();
    try {
        await device.play(slot);
        return true;
    } catch {
        if (slot === state.active) {
            state.loading = false;
        }
        return false;
    }
}

function activate(slot: Slot): void {
    state.active = slot;
    state.position = device.position(slot) ?? 0;
    state.duration = finiteOrZero(device.duration(slot));
}

async function play(loaded: Loaded): Promise<boolean> {
    const slot = (['A', 'B'] as const).find((candidate) => state.slots[candidate]?.link.id === loaded.link.id);
    if (slot !== undefined) {
        if (slot !== state.active) {
            await switchTo(slot);
        }
        return state.playing ? true : start(slot);
    }
    unload('B');
    device.pause('A');
    activate('A');
    state.match = null;
    if (!load('A', loaded)) {
        return false;
    }
    return start('A');
}

function pause(): void {
    device.pause(state.active);
}

async function resume(): Promise<boolean> {
    return state.slots[state.active] === null ? false : start(state.active);
}

function stop(): void {
    unload('A');
    unload('B');
    state.active = 'A';
    state.playing = false;
    state.loading = false;
    state.position = 0;
    state.duration = 0;
    state.failed = null;
    state.match = null;
    state.measuring = false;
}

function seek(seconds: number): void {
    if (device.position(state.active) === null) {
        return;
    }
    const length = device.duration(state.active);
    const end = Number.isFinite(length) ? length : seconds;
    device.seek(state.active, Math.max(0, Math.min(seconds, end)));
    state.position = device.position(state.active) ?? 0;
}

function skip(delta: number): void {
    const position = device.position(state.active);
    if (position !== null) {
        seek(position + delta * SKIP_SECONDS);
    }
}

async function toggle(loaded: Loaded): Promise<boolean> {
    if (state.slots[state.active]?.link.id === loaded.link.id && state.playing) {
        pause();
        return true;
    }
    return play(loaded);
}

async function switchTo(slot: Slot): Promise<boolean> {
    if (slot === state.active || state.slots[slot] === null) {
        return slot === state.active;
    }
    const from = state.active;
    const wasPlaying = state.playing;
    const position = device.position(from) ?? 0;
    const length = device.duration(slot);
    device.seek(slot, Number.isFinite(length) && length > 0 ? Math.min(position, length) : position);
    activate(slot);
    state.position = position;
    state.playing = wasPlaying;
    let started = true;
    if (wasPlaying) {
        started = await start(slot);
    } else {
        applyGains();
    }
    device.pause(from);
    applyGains();
    return started;
}

async function measure(link: PlayableLink): Promise<number> {
    const known = loudness.get(link.id);
    if (known !== undefined) {
        return known;
    }
    const url = mediaUrl(link);
    const measured = url === null ? null : device.measure(url);
    if (measured === null) {
        return Promise.reject(new Error('unmeasurable'));
    }
    loudness.set(link.id, measured);
    measured.catch(() => {
        loudness.delete(link.id);
    });
    return measured;
}

async function rematch(): Promise<void> {
    const a = state.slots.A;
    const b = state.slots.B;
    if (!state.matching || a === null || b === null) {
        state.match = null;
        applyGains();
        return;
    }
    state.measuring = true;
    try {
        const [left, right] = await Promise.all([measure(a.link), measure(b.link)]);
        if (state.slots.A?.link.id === a.link.id && state.slots.B?.link.id === b.link.id) {
            state.match = levelMatch(left, right);
        }
    } catch {
        state.match = null;
    } finally {
        state.measuring = false;
        applyGains();
    }
}

async function compare(a: Loaded, b: Loaded): Promise<boolean> {
    unload('A');
    unload('B');
    state.match = null;
    activate('B');
    if (!load('A', a) || !load('B', b)) {
        return false;
    }
    state.position = 0;
    state.duration = 0;
    state.loading = true;
    const started = await start('B');
    void rematch();
    return started;
}

async function playAsB(loaded: Loaded): Promise<boolean> {
    if (state.slots.A === null || state.slots.A.link.id === loaded.link.id) {
        return play(loaded);
    }
    const position = device.position(state.active) ?? 0;
    device.pause(state.active);
    unload('B');
    activate('B');
    state.match = null;
    if (!load('B', loaded)) {
        return false;
    }
    device.seekOnceLoaded('B', position);
    void rematch();
    return start('B');
}

async function setMatching(on: boolean): Promise<void> {
    state.matching = on;
    await rematch();
}

export function usePlayer() {
    return {
        state,
        current: computed(() => state.slots[state.active]),
        play,
        pause,
        resume,
        stop,
        seek,
        skip,
        toggle,
        compare,
        playAsB,
        switchTo,
        setMatching,
        playing: (linkId: string): boolean => state.slots[state.active]?.link.id === linkId && state.playing,
        loading: (linkId: string): boolean => state.slots[state.active]?.link.id === linkId && state.loading,
        deckOf: (linkId: string): Slot | null => {
            if (state.slots.B === null) {
                return null;
            }
            return state.slots.A?.link.id === linkId ? 'A' : state.slots.B.link.id === linkId ? 'B' : null;
        },
    };
}
