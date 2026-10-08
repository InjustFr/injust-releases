import { reactive } from 'vue';

interface ImportWizardState {
    open: boolean;
    folder: string | null;
    opened: number;
}

const state = reactive<ImportWizardState>({ open: false, folder: null, opened: 0 });

const fresh = reactive(new Set<string>());

export const isFreshSong = (songId: string): boolean => fresh.has(songId);

export function rememberFreshSongs(ids: readonly string[]): void {
    for (const id of ids) {
        fresh.add(id);
    }
}

export function forgetFreshSongs(ids: readonly string[]): void {
    for (const id of ids) {
        fresh.delete(id);
    }
}

export function useImportWizard() {
    return {
        state,
        open: (folder: string | null = null): void => {
            state.folder = folder;
            state.opened += 1;
            state.open = true;
        },
        close: (): void => {
            state.open = false;
        },
    };
}
