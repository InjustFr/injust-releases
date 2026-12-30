import { rms, type Slot } from '../../domain/player/loudness';

const EVENTS = ['playing', 'pause', 'waiting', 'canplay', 'ended', 'timeupdate', 'loadedmetadata', 'error'] as const;

export type DeckEvent = (typeof EVENTS)[number];

export interface AudioDevice {
    load(slot: Slot, url: string): void;
    unload(slot: Slot): void;
    wake(): Promise<void> | null;
    play(slot: Slot): Promise<void>;
    pause(slot: Slot): void;
    position(slot: Slot): number | null;
    duration(slot: Slot): number;
    seek(slot: Slot, seconds: number): void;
    seekOnceLoaded(slot: Slot, seconds: number): void;
    setLevel(slot: Slot, level: number): void;
    measure(url: string): Promise<number> | null;
}

interface Deck {
    element: HTMLAudioElement;
    gain: GainNode | null;
}

export function createAudioDevice(on: (slot: Slot, event: DeckEvent) => void): AudioDevice {
    const decks = new Map<Slot, Deck>();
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

    function deck(slot: Slot): Deck {
        const known = decks.get(slot);
        if (known !== undefined) {
            return known;
        }
        const element = new Audio();
        element.preload = 'auto';
        element.crossOrigin = 'anonymous';
        for (const event of EVENTS) {
            element.addEventListener(event, () => {
                if (event !== 'error' || element.getAttribute('src') !== null) {
                    on(slot, event);
                }
            });
        }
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

    return {
        load: (slot, url) => {
            deck(slot).element.src = url;
        },
        unload: (slot) => {
            const current = decks.get(slot);
            if (current !== undefined) {
                current.element.pause();
                current.element.removeAttribute('src');
                current.element.load();
            }
        },
        wake: () => (context !== null && context.state === 'suspended' ? context.resume().catch(() => undefined) : null),
        play: (slot) => deck(slot).element.play(),
        pause: (slot) => {
            decks.get(slot)?.element.pause();
        },
        position: (slot) => decks.get(slot)?.element.currentTime ?? null,
        duration: (slot) => decks.get(slot)?.element.duration ?? Number.NaN,
        seek: (slot, seconds) => {
            deck(slot).element.currentTime = seconds;
        },
        seekOnceLoaded: (slot, seconds) => {
            const { element } = deck(slot);
            element.addEventListener(
                'loadedmetadata',
                () => {
                    element.currentTime = Math.min(seconds, Number.isFinite(element.duration) ? element.duration : seconds);
                },
                { once: true },
            );
        },
        setLevel: (slot, level) => {
            const current = decks.get(slot);
            if (current === undefined) {
                return;
            }
            if (current.gain !== null && context !== null) {
                current.gain.gain.setValueAtTime(level, context.currentTime);
            } else {
                current.element.volume = Math.min(1, Math.max(0, level));
            }
        },
        measure: (url) => {
            const audio = audioContext();
            if (audio === null) {
                return null;
            }
            return fetch(url)
                .then((response) => {
                    if (!response.ok) {
                        throw new Error(String(response.status));
                    }
                    return response.arrayBuffer();
                })
                .then((bytes) => audio.decodeAudioData(bytes))
                .then((buffer) => rms(Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index))));
        },
    };
}
