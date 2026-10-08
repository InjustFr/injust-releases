<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ReleaseDetailView } from '../../../contract/views';
import BaseButton from '../components/ui/BaseButton.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import RowMenu from '../components/ui/RowMenu.vue';
import type { ApiError } from '../api/ApiError';
import { releaseLede, type LedeClause } from '../releases/lede';
import { SEPARATOR, type MenuEntry } from '../ui/menu';
import { useApi } from '../composables/useApi';
import { useDayFormat } from '../composables/useDayFormat';
import { useReleaseActions } from '../composables/useReleaseActions';
import { useReleaseDialogs } from '../composables/useReleaseDialogs';
import { useToast } from '../composables/useToast';

const { t } = useI18n();
const api = useApi();
const route = useRoute();
const router = useRouter();
const toast = useToast();
const format = useDayFormat();
const dialogs = useReleaseDialogs();
const actions = useReleaseActions();

const release = ref<ReleaseDetailView | null>(null);
const id = computed(() => (typeof route.params['id'] === 'string' ? route.params['id'] : ''));

function failed(error: ApiError): void {
    toast.error(error.message);
    if (error.isNotFound()) {
        void router.replace('/releases');
    }
}

watch(
    id,
    (value) => {
        release.value = null;
        if (value !== '') {
            void api.load('show-release', { id: value }, release, failed).catch(() => undefined);
        }
    },
    { immediate: true },
);

const clauseText = (clause: LedeClause): string => {
    switch (clause.key) {
        case 'release.lede.collection':
            return t(clause.key, { type: t(`releases.types.${clause.type}`), n: clause.count }, clause.count);
        case 'release.lede.singleOf':
            return t(clause.key, { parent: clause.parent });
        case 'release.lede.outOn':
            return t(clause.key, { longDate: format.value.longDate(clause.day), n: clause.count });
        case 'release.lede.beforeParent':
            return t(clause.key, {
                longDate: format.value.longDate(clause.day),
                weeks: clause.weeks,
                parentType: t(`releases.noun.${clause.parentType}`),
            });
        case 'release.lede.tomorrow':
        case 'release.lede.outSince':
            return t(clause.key, { longDate: format.value.longDate(clause.day) });
        case 'release.lede.outFor':
            return t(clause.key, { longDate: format.value.longDate(clause.day), n: clause.count }, clause.count);
        case 'release.lede.late':
            return t(clause.key, { n: clause.count }, clause.count);
        default:
            return t(clause.key);
    }
};

const lede = computed(() => {
    const current = release.value;
    if (current === null) {
        return null;
    }
    return releaseLede({ ...current, lateCount: current.plan.overdueCount })
        .map(clauseText)
        .join(' ');
});

const menu = computed<MenuEntry[]>(() => {
    const current = release.value;
    if (current === null) {
        return [];
    }
    return [
        {
            id: 'change-type',
            label: t('release.changeType'),
            run: () => {
                dialogs.changeType(current);
            },
        },
        SEPARATOR,
        {
            id: 'delete-release',
            label: t('release.delete'),
            danger: true,
            run: () => {
                void actions.remove(current);
            },
        },
    ];
});
</script>

<template>
    <div class="release-page">
        <PageHeader :title="release?.title ?? ''" :lede="lede">
            <template v-if="release !== null" #actions>
                <BaseButton size="compact" @click="dialogs.reschedule(release)">
                    {{ release.releaseOn === null ? t('release.setReleaseDate') : t('release.changeReleaseDate') }}
                </BaseButton>
                <RowMenu :items="menu" />
            </template>
        </PageHeader>
    </div>
</template>
