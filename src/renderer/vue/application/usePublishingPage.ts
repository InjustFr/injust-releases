import { ref } from 'vue';
import type { FootageView, PublishingView, ReleasesView, SongsView, StatsView } from '../../../contract/views';
import { useApi } from './useApi';
import { useSubmit } from './useSubmit';

export function usePublishingPage() {
    const api = useApi();
    const { fail } = useSubmit();
    const view = ref<PublishingView | null>(null);
    const songs = ref<SongsView | null>(null);
    const releases = ref<ReleasesView | null>(null);
    const footage = ref<FootageView | null>(null);
    const stats = ref<StatsView | null>(null);

    void api.load('show-publishing', {}, view, fail).catch(() => undefined);
    void api.load('list-songs', {}, songs).catch(() => undefined);
    void api.load('list-releases', {}, releases).catch(() => undefined);
    void api.load('show-stats', {}, stats).catch(() => undefined);
    void api.load('show-footage', {}, footage).catch(() => undefined);

    return { view, songs, releases, footage, stats };
}
