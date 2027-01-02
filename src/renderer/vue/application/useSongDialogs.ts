import { reactive } from 'vue';
import type { ReleaseRefView, SongDetailView, SongRefView } from '../../../contract/views';

export type SongField = 'title' | 'bpm' | 'key' | 'tuning' | 'duration' | 'isrc';

export interface AddingToRelease extends SongRefView {
    on: string[];
}

interface SongDialogsState {
    adding: boolean;
    title: string;
    addingToRelease: AddingToRelease | null;
    makingSingle: SongRefView | null;
    editing: SongDetailView | null;
    field: SongField;
}

const state = reactive<SongDialogsState>({
    adding: false,
    title: '',
    addingToRelease: null,
    makingSingle: null,
    editing: null,
    field: 'title',
});

export function useSongDialogs() {
    return {
        state,
        add: (title = ''): void => {
            state.title = title;
            state.adding = true;
        },
        addToRelease: (song: SongRefView & { releases: readonly Pick<ReleaseRefView, 'id'>[] }): void => {
            state.addingToRelease = { id: song.id, title: song.title, on: song.releases.map((release) => release.id) };
        },
        makeSingle: (song: SongRefView): void => {
            state.makingSingle = { id: song.id, title: song.title };
        },
        edit: (song: SongDetailView, field: SongField = 'title'): void => {
            state.field = field;
            state.editing = song;
        },
    };
}
