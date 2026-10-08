import { reactive } from 'vue';
import type { FileLinkView } from '../../../contract/views';
import { mediaUrl } from '../files/mediaUrl';

export interface Loaded {
    link: Pick<FileLinkView, 'id' | 'name' | 'missing' | 'playable' | 'previewable'>;
    title: string;
}

interface PlayerState {
    loaded: Loaded | null;
    playing: boolean;
    loading: boolean;
    position: number;
    duration: number;
    failed: string | null;
}

const state = reactive<PlayerState>({ loaded: null, playing: false, loading: false, position: 0, duration: 0, failed: null });
let audio: HTMLAudioElement | null = null;

function element(): HTMLAudioElement {
    if (audio !== null) {
        return audio;
    }
    const created = new Audio();
    created.preload = 'auto';
    created.addEventListener('playing', () => {
        state.playing = true;
        state.loading = false;
    });
    created.addEventListener('pause', () => {
        state.playing = false;
    });
    created.addEventListener('waiting', () => {
        state.loading = true;
    });
    created.addEventListener('canplay', () => {
        state.loading = false;
    });
    created.addEventListener('ended', () => {
        state.playing = false;
        state.position = 0;
    });
    created.addEventListener('timeupdate', () => {
        state.position = created.currentTime;
    });
    created.addEventListener('loadedmetadata', () => {
        state.duration = Number.isFinite(created.duration) ? created.duration : 0;
    });
    created.addEventListener('error', () => {
        state.playing = false;
        state.loading = false;
        state.failed = state.loaded?.link.id ?? null;
    });
    audio = created;
    return created;
}

function load(loaded: Loaded): boolean {
    const url = mediaUrl(loaded.link);
    if (url === null) {
        return false;
    }
    const player = element();
    state.loaded = loaded;
    state.failed = null;
    state.position = 0;
    state.duration = 0;
    state.loading = true;
    player.src = url;
    return true;
}

async function play(loaded: Loaded): Promise<boolean> {
    if (state.loaded?.link.id !== loaded.link.id && !load(loaded)) {
        return false;
    }
    try {
        await element().play();
        return true;
    } catch {
        state.loading = false;
        return false;
    }
}

function pause(): void {
    audio?.pause();
}

function stop(): void {
    audio?.pause();
    if (audio !== null) {
        audio.removeAttribute('src');
        audio.load();
    }
    state.loaded = null;
    state.playing = false;
    state.loading = false;
    state.position = 0;
    state.duration = 0;
}

function seek(seconds: number): void {
    const player = element();
    player.currentTime = Math.max(0, Math.min(seconds, Number.isFinite(player.duration) ? player.duration : seconds));
}

async function toggle(loaded: Loaded): Promise<boolean> {
    if (state.loaded?.link.id === loaded.link.id && state.playing) {
        pause();
        return true;
    }
    return play(loaded);
}

export function usePlayer() {
    return {
        state,
        play,
        pause,
        stop,
        seek,
        toggle,
        playing: (linkId: string): boolean => state.loaded?.link.id === linkId && state.playing,
        loading: (linkId: string): boolean => state.loaded?.link.id === linkId && state.loading,
    };
}
