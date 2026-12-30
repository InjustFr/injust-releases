<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, FootageShootView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import ReleaseSleeve from '../releases/ReleaseSleeve.vue';
import { shootRows } from '../../../domain/footage/shoots';
import { useClipImport } from '../../../application/useClipImport';
import { useDayFormat } from '../../../application/useDayFormat';

const props = defineProps<{ shoots: readonly FootageShootView[]; today: DayString; covers: ReadonlyMap<string, string | null> }>();

const { t } = useI18n();
const format = useDayFormat();
const clipImport = useClipImport();
const all = ref(false);
const rows = computed(() => shootRows(props.shoots, all.value));

const titleOf = (shoot: FootageShootView): string => shoot.step.title ?? t(`steps.${shoot.step.templateKey}.title`);

function whenOf(shoot: FootageShootView): string {
    if (shoot.step.status === 'done' && shoot.step.doneOn !== null) {
        return t('footage.shootDone', { day: format.value.day(shoot.step.doneOn, props.today) });
    }
    return shoot.step.status === 'skipped' ? t('footage.shootSkipped') : t('footage.shootOpen');
}

const planLink = (shoot: FootageShootView) => ({
    path: `/releases/${shoot.release.id}`,
    query: { tab: 'plan' },
    hash: `#step-${shoot.step.id}`,
});

function importInto(shoot: FootageShootView): void {
    void clipImport.onReleaseStep(shoot.release.id, shoot.step, shoot.release.title);
}
</script>

<template>
    <ul class="footage-shoots" role="list">
        <li v-for="shoot in rows.shown" :key="shoot.step.id" class="footage-shoots__row" :data-shoot="shoot.step.templateKey">
            <div class="footage-shoots__body">
                <span class="footage-shoots__head">
                    <RouterLink class="footage-shoots__title" :to="planLink(shoot)">{{ titleOf(shoot) }}</RouterLink>
                    <span class="footage-shoots__release">
                        <ReleaseSleeve size="xs" :cover-link-id="covers.get(shoot.release.id) ?? null" :title="shoot.release.title" />
                        <RouterLink class="footage-shoots__link" :to="`/releases/${shoot.release.id}`">{{
                            shoot.release.title
                        }}</RouterLink>
                    </span>
                    <span class="footage-shoots__when tnum">{{ whenOf(shoot) }}</span>
                </span>
                <p class="footage-shoots__line">
                    <span v-if="shoot.folder !== null" :class="{ 'footage-shoots__missing': shoot.folder.missing }">{{
                        t('footage.shootFolder', { folder: shoot.folder.name })
                    }}</span>
                    {{
                        shoot.clips === 0
                            ? t('footage.shootNone')
                            : t('footage.shootLine', { n: shoot.clips, ready: shoot.ready }, shoot.clips)
                    }}
                </p>
            </div>
            <BaseButton size="compact" class="footage-shoots__import" @click="importInto(shoot)">{{
                shoot.clips === 0 ? t('footage.importAction') : t('footage.importOthers')
            }}</BaseButton>
        </li>
        <li v-if="rows.hidden > 0" class="footage-shoots__more">
            <BaseButton size="compact" variant="ghost" @click="all = true">{{
                t('footage.moreShoots', { n: rows.hidden }, rows.hidden)
            }}</BaseButton>
        </li>
    </ul>
</template>

<style scoped>
.footage-shoots {
    display: flex;
    flex-direction: column;
}

.footage-shoots__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    min-height: var(--row-min);
    padding: var(--space-2) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.footage-shoots__more {
    padding-top: var(--space-2);
}

.footage-shoots__row:first-child {
    border-top: none;
}

.footage-shoots__body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.footage-shoots__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-3);
}

.footage-shoots__title {
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
    text-decoration: none;
}

.footage-shoots__title:hover,
.footage-shoots__link:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.footage-shoots__release {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.footage-shoots__link {
    color: inherit;
    text-decoration: none;
}

.footage-shoots__when {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.footage-shoots__line {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
    overflow-wrap: anywhere;
}

.footage-shoots__missing {
    color: var(--color-missing);
}
</style>
