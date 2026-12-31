import { ref, watch } from 'vue';
import type { ReleasesView, SongsView } from '../../../contract/views';
import { useApi } from './useApi';
import { rememberToday } from './useToday';

export function useShellData() {
    const api = useApi();
    const releases = ref<ReleasesView | null>(null);
    const songs = ref<SongsView | null>(null);

    void api.load('list-releases', {}, releases).catch(() => undefined);
    void api.load('list-songs', {}, songs).catch(() => undefined);

    watch(releases, (view) => {
        if (view !== null) {
            rememberToday(view.today);
        }
    });

    const setPageContext = (linkFiles: boolean): void => {
        api.act('set-page-context', { linkFiles }).catch(() => undefined);
    };

    return { releases, songs, setPageContext };
}
