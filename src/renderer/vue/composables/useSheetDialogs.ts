import { reactive } from 'vue';
import type { ContributorView, DayString, SongRefView } from '../../../contract/views';

export interface GenresTarget {
    id: string;
    title: string;
    genres: { primary: string | null; secondary: string | null };
}

export interface ContributorTarget {
    contributor: ContributorView | null;
    name: string;
    isSelf: boolean;
    resolve: ((id: string | null) => void) | null;
}

interface SheetDialogsState {
    info: { songId: string; field: string | null } | null;
    credits: { songId: string } | null;
    contributor: ContributorTarget | null;
    genres: GenresTarget | null;
    declare: { song: SongRefView; on: DayString | null } | null;
}

const state = reactive<SheetDialogsState>({ info: null, credits: null, contributor: null, genres: null, declare: null });

export function useSheetDialogs() {
    return {
        state,
        releaseInfo: (songId: string, field: string | null = null): void => {
            state.info = { songId, field };
        },
        credits: (songId: string): void => {
            state.credits = { songId };
        },
        contributor: (contributor: ContributorView | null, prefill: { name?: string; isSelf?: boolean } = {}): Promise<string | null> =>
            new Promise((resolve) => {
                state.contributor?.resolve?.(null);
                state.contributor = {
                    contributor,
                    name: prefill.name ?? contributor?.creditedName ?? '',
                    isSelf: prefill.isSelf ?? contributor?.isSelf ?? false,
                    resolve,
                };
            }),
        genres: (release: GenresTarget): void => {
            state.genres = { id: release.id, title: release.title, genres: { ...release.genres } };
        },
        declare: (song: SongRefView, on: DayString | null = null): void => {
            state.declare = { song: { id: song.id, title: song.title }, on };
        },
    };
}
