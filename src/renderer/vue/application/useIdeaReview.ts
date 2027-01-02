import { computed, ref, watch } from 'vue';
import type { SongDetailView } from '../../../contract/views';
import { reviewOrder, reviewSound } from '../domain/songs/review';
import { useApi } from './useApi';
import { usePlayer, type Loaded } from './usePlayer';
import { useSongActions } from './useSongActions';

export function useIdeaReview(saveNotes: () => Promise<boolean>) {
    const api = useApi();
    const actions = useSongActions();
    const player = usePlayer();

    const ids = ref<readonly string[] | null>(null);
    const index = ref(0);
    const followed = ref<SongDetailView | null>(null);

    const total = computed(() => ids.value?.length ?? 0);
    const atEnd = computed(() => total.value > 0 && index.value >= total.value);
    const id = computed(() => ids.value?.[index.value]);
    const song = computed(() => (followed.value !== null && followed.value.id === id.value ? followed.value : null));
    const sound = computed(() => (song.value === null ? null : reviewSound(song.value)));
    const bounce = computed<Loaded | null>(() =>
        song.value === null || sound.value?.kind !== 'play'
            ? null
            : { link: sound.value.file, title: song.value.title, songId: song.value.id },
    );

    player.stop();

    watch(id, (next) => {
        if (next !== undefined) {
            actions.followSong(next, followed);
        }
    });
    watch(
        () => song.value?.id,
        () => {
            if (bounce.value !== null) {
                void player.play(bounce.value);
            }
        },
    );

    async function open(): Promise<void> {
        try {
            ids.value = reviewOrder((await api.get('list-songs', {})).songs);
        } catch (error) {
            actions.fail(error);
        }
    }

    async function go(delta: 1 | -1): Promise<void> {
        if (!(await saveNotes())) {
            return;
        }
        const next = Math.max(0, Math.min(total.value, index.value + delta));
        if (next !== index.value) {
            player.stop();
            index.value = next;
        }
    }

    return {
        ids,
        index,
        total,
        atEnd,
        song,
        sound,
        bounce,
        open,
        next: () => go(1),
        previous: () => go(-1),
    };
}
