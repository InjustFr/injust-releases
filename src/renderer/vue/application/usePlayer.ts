import { computed, reactive } from 'vue';
import type { FileLinkView } from '../../../contract/views';
import { mediaUrl } from '../domain/files/mediaUrl';
import { levelMatch, rms, type LevelMatch, type Slot } from '../domain/player/loudness';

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

interface Deck {
    element: HTMLAudioElement;
    gain: GainNode | null;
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

const decks = new Map<Slot, Deck>();
const loudness = new Map<string, Promise<number>>();
let context: AudioContext | null = null;
let contextFailed = false;

function audioContext(): AudioContext | null {
    if (context !== null || contextFailed) {
        return context;
    }
    try {
        context = new AudioContext();
    } catch {
        contextFailed = true;
    }
    return context;
}

function listen(slot: Slot, element: HTMLAudioElement): void {
    const isActive = (): boolean => state.active === slot;
    element.addEventListener('playing', () => {
        if (isActive()) {
            state.playing = true;
            state.loading = false;
        }
    });
    element.addEventListener('pause', () => {
        if (isActive()) {
            state.playing = false;
        }
    });
    element.addEventListener('waiting', () => {
        if (isActive()) {
            state.loading = true;
        }
    });
    element.addEventListener('canplay', () => {
        if (isActive()) {
            state.loading = false;
        }
    });
    element.addEventListener('ended', () => {
        if (isActive()) {
            state.playing = false;
            state.position = 0;
        }
    });
    element.addEventListener('timeupdate', () => {
        if (isActive()) {
            state.position = element.currentTime;
        }
    });
    element.addEventListener('loadedmetadata', () => {
        if (isActive()) {
            state.duration = Number.isFinite(element.duration) ? element.duration : 0;
        }
    });
    element.addEventListener('error', () => {
        if (isActive() && element.getAttribute('src') !== null) {
            state.playing = false;
            state.loading = false;
            state.failed = state.slots[slot];
        }
    });
}

function deck(slot: Slot): Deck {
    const known = decks.get(slot);
    if (known !== undefined) {
        return known;
    }
    const element = new Audio();
    element.preload = 'auto';
    element.crossOrigin = 'anonymous';
    listen(slot, element);
    const audio = audioContext();
    let gain: GainNode | null = null;
    if (audio !== null) {
        try {
            const source = audio.createMediaElementSource(element);
            gain = audio.createGain();
            source.connect(gain).connect(audio.destination);
        } catch {
            gain = null;
        }
    }
    const created = { element, gain };
    decks.set(slot, created);
    return created;
}

function levelOf(slot: Slot): number {
    if (slot !== state.active) {
        return 0;
    }
    return state.matching && state.match !== null && state.slots.B !== null ? state.match.gains[slot] : 1;
}

function applyGains(): void {
    const audio = context;
    for (const slot of ['A', 'B'] as const) {
        const current = decks.get(slot);
        if (current === undefined) {
            continue;
        }
        const level = levelOf(slot);
        if (current.gain !== null && audio !== null) {
            current.gain.gain.setValueAtTime(level, audio.currentTime);
        } else {
            current.element.volume = Math.min(1, Math.max(0, level));
        }
    }
}

function unload(slot: Slot): void {
    const current = decks.get(slot);
    if (current !== undefined) {
        current.element.pause();
        current.element.removeAttribute('src');
        current.element.load();
    }
    state.slots[slot] = null;
}

function load(slot: Slot, loaded: Loaded): boolean {
    const url = mediaUrl(loaded.link);
    if (url === null) {
        return false;
    }
    const current = deck(slot);
    state.slots[slot] = { ...loaded, songId: loaded.songId ?? null };
    state.failed = null;
    current.element.src = url;
    if (slot === state.active) {
        state.position = 0;
        state.duration = 0;
        state.loading = true;
    }
    return true;
}

async function start(slot: Slot): Promise<boolean> {
    const audio = context;
    if (audio !== null && audio.state === 'suspended') {
        await audio.resume().catch(() => undefined);
    }
    applyGains();
    try {
        await deck(slot).element.play();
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
    const element = decks.get(slot)?.element;
    state.position = element?.currentTime ?? 0;
    state.duration = element !== undefined && Number.isFinite(element.duration) ? element.duration : 0;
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
    decks.get('A')?.element.pause();
    activate('A');
    state.match = null;
    if (!load('A', loaded)) {
        return false;
    }
    return start('A');
}

function pause(): void {
    decks.get(state.active)?.element.pause();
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
    const element = decks.get(state.active)?.element;
    if (element === undefined) {
        return;
    }
    const end = Number.isFinite(element.duration) ? element.duration : seconds;
    element.currentTime = Math.max(0, Math.min(seconds, end));
    state.position = element.currentTime;
}

function skip(delta: number): void {
    const element = decks.get(state.active)?.element;
    if (element !== undefined) {
        seek(element.currentTime + delta * SKIP_SECONDS);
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
    const from = deck(state.active).element;
    const to = deck(slot).element;
    const wasPlaying = state.playing;
    const position = from.currentTime;
    if (Number.isFinite(to.duration) && to.duration > 0) {
        to.currentTime = Math.min(position, to.duration);
    } else {
        to.currentTime = position;
    }
    activate(slot);
    state.position = position;
    state.playing = wasPlaying;
    let started = true;
    if (wasPlaying) {
        started = await start(slot);
    } else {
        applyGains();
    }
    from.pause();
    applyGains();
    return started;
}

async function measure(link: PlayableLink): Promise<number> {
    const known = loudness.get(link.id);
    if (known !== undefined) {
        return known;
    }
    const url = mediaUrl(link);
    const audio = audioContext();
    if (url === null || audio === null) {
        return Promise.reject(new Error('unmeasurable'));
    }
    const measured = fetch(url)
        .then((response) => {
            if (!response.ok) {
                throw new Error(String(response.status));
            }
            return response.arrayBuffer();
        })
        .then((bytes) => audio.decodeAudioData(bytes))
        .then((buffer) => rms(Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index))));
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
    const position = decks.get(state.active)?.element.currentTime ?? 0;
    decks.get(state.active)?.element.pause();
    unload('B');
    activate('B');
    state.match = null;
    if (!load('B', loaded)) {
        return false;
    }
    const element = deck('B').element;
    element.addEventListener(
        'loadedmetadata',
        () => {
            element.currentTime = Math.min(position, Number.isFinite(element.duration) ? element.duration : position);
        },
        { once: true },
    );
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
