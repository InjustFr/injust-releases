<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ReleaseSummaryView, ReleasesView, SongsView } from '../../../../contract/views';
import ReleaseShelf from '../components/releases/ReleaseShelf.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { shelfCounts, shelvesOf } from '../../domain/releases/shelf';
import { releaseInks } from '../../domain/songs/ink';
import { useApi } from '../../application/useApi';
import { useContextMenu } from '../../application/useContextMenu';
import { useReleaseActions } from '../../application/useReleaseActions';
import { useReleaseDialogs } from '../../application/useReleaseDialogs';
import { useToast } from '../../application/useToast';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const dialogs = useReleaseDialogs();
const actions = useReleaseActions();
const contextMenu = useContextMenu();

const view = ref<ReleasesView | null>(null);
const songs = ref<SongsView | null>(null);

void api
    .load('list-releases', {}, view, (error) => {
        toast.failure(error, t('common.unexpected'));
    })
    .catch(() => undefined);
void api.load('list-songs', {}, songs).catch(() => undefined);

const releases = computed(() => view.value?.releases ?? []);
const shelves = computed(() => shelvesOf(releases.value));
const inks = computed(() => releaseInks(songs.value?.songs ?? [], releases.value));

const lede = computed(() => {
    if (view.value === null || releases.value.length === 0) {
        return null;
    }
    const counts = shelfCounts(releases.value);
    const coming = counts.coming > 0 ? t('releases.lede.coming', { n: counts.coming }) : t('releases.lede.nothingComing');
    if (counts.out === 0) {
        return t('releases.lede.single', { part: coming });
    }
    return t('releases.lede.join', { coming, out: t('releases.lede.out', { n: counts.out }, counts.out) });
});

async function openMenu(release: ReleaseSummaryView, event: MouseEvent): Promise<void> {
    event.preventDefault();
    await contextMenu.show(await actions.menu(release));
}
</script>

<template>
    <div class="releases-page">
        <PageHeader :title="t('releases.title')" :lede="lede">
            <template #actions>
                <BaseButton variant="primary" size="compact" @click="dialogs.create()">{{ t('releases.newRelease') }}</BaseButton>
            </template>
        </PageHeader>
        <EmptyState v-if="view !== null && releases.length === 0" :text="t('releases.empty')">
            <BaseButton variant="primary" @click="dialogs.create()">{{ t('releases.newRelease') }}</BaseButton>
        </EmptyState>
        <template v-else-if="view !== null">
            <ReleaseShelf
                v-if="shelves.collections.coming.length + shelves.collections.out.length > 0"
                id="shelf-collections"
                :title="t('releases.albumsEps')"
                :shelf="shelves.collections"
                :inks="inks"
                :today="view.today"
                @menu="openMenu"
            />
            <ReleaseShelf
                v-if="shelves.singles.coming.length + shelves.singles.out.length > 0"
                id="shelf-singles"
                :title="t('releases.singles')"
                :shelf="shelves.singles"
                :inks="inks"
                :today="view.today"
                @menu="openMenu"
            />
            <p class="releases-page__legend">{{ t('releases.legend') }}</p>
        </template>
    </div>
</template>

<style scoped>
.releases-page {
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
}

.releases-page__legend {
    color: var(--color-muted);
    font: 400 var(--text-small) / 1.45 var(--font-sleeve);
}

@container main (max-width: 52rem) {
    .releases-page {
        --shelf-album: 9rem;
        --shelf-ep: 7.5rem;
        --shelf-single: 5.25rem;
    }
}
</style>
