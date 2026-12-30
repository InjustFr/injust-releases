import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ReleaseSummaryView } from '../../../contract/views';
import type { Capture } from '../domain/errors/Capture';
import { useApi } from './useApi';
import { useChoosePaths } from './useLinkFiles';
import { useSongActions } from './useSongActions';
import { useToast } from './useToast';

export function useAddSong() {
    const api = useApi();
    const toast = useToast();
    const actions = useSongActions();
    const choose = useChoosePaths();
    const { t } = useI18n();

    const releases = ref<ReleaseSummaryView[]>([]);

    async function loadReleases(): Promise<void> {
        releases.value = (await actions.releases()).filter((release) => !release.out);
    }

    async function chooseRecording(): Promise<string | null> {
        return (await choose())[0] ?? null;
    }

    async function createSong(title: string, releaseId: string | null): Promise<string> {
        if (releaseId === null) {
            return (await api.change('create-song', { title })).id;
        }
        const release = await api.change('add-new-song-to-release', { releaseId, title });
        const track = release.tracks.reduce((last, candidate) => (candidate.position > last.position ? candidate : last));
        return track.song.id;
    }

    async function add(
        song: { title: string; releaseId: string | null; recording: string | null },
        done: () => void,
        capture: Capture,
    ): Promise<void> {
        try {
            const songId = await createSong(song.title, song.releaseId);
            if (song.recording !== null) {
                await api.change('link-files', { target: { type: 'song', id: songId }, paths: [song.recording], kind: null });
            }
            const title = song.title.trim();
            const release = releases.value.find((candidate) => candidate.id === song.releaseId);
            done();
            toast.success(
                release === undefined ? t('songs.add.done', { title }) : t('songs.add.doneToRelease', { title, release: release.title }),
            );
        } catch (error) {
            if (!capture(error)) {
                actions.fail(error);
            }
        }
    }

    return { releases, loadReleases, chooseRecording, add };
}
