<script setup lang="ts">
import { computed, watch } from 'vue';
import { ChevronRight } from '@lucide/vue';
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger } from 'reka-ui';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ImportCandidateView, LibraryRootView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseModal from '../ui/BaseModal.vue';
import { localToday } from '../../../domain/dates/days';
import { isVersioned } from '../../../domain/files/kinds';
import { useDayFormat } from '../../../application/useDayFormat';
import { useImportSteps } from '../../../application/useImportSteps';
import { useImportWizard } from '../../../application/useImportWizard';
import { useLinkSuggestions } from '../../../application/useLinkSuggestions';
import { importGroups, isSelectable, suggestionRoot, type ImportGroup } from '../../../domain/library/importGroups';
import { folderCrumbs } from '../../../domain/library/roots';
import { moveBetweenChecks } from '../../ui/roving';

const i18n = useI18n();
const { t } = i18n;
const router = useRouter();
const format = useDayFormat();
const wizard = useImportWizard();
const suggestions = useLinkSuggestions();
const {
    phase,
    roots,
    trail,
    preview,
    selection,
    report,
    failure,
    undone,
    folder,
    chosen,
    start,
    chooseFolder,
    openCollection,
    back,
    setSelected,
    allSelected,
    toggleGroup,
    submit,
    undo,
} = useImportSteps();

const open = computed({
    get: () => wizard.state.open,
    set: (value: boolean) => {
        if (!value) {
            wizard.close();
        }
    },
});

const parent = computed(() => trail.value.at(-2) ?? null);
const folderLabel = (path: string): string => folderCrumbs(path, roots.value).join(' › ');
const groups = computed(() => importGroups(preview.value?.candidates ?? []));
const findRoot = computed(() => suggestionRoot(roots.value, trail.value[0] ?? null));

watch(() => wizard.state.opened, start);

const selectableGroup = (group: ImportGroup): boolean => group === 'song' || group === 'matched' || group === 'variant';

function rowTitle(candidate: ImportCandidateView): string {
    return candidate.classification === 'song' ? candidate.title : candidate.name;
}

function bounceVersion(bounce: NonNullable<ImportCandidateView['bounce']>): string {
    return bounce.version !== null && isVersioned(bounce.kind)
        ? t(`files.label.${bounce.kind}`, { n: bounce.version })
        : t(`files.kind.${bounce.kind}`);
}

function rowLines(candidate: ImportCandidateView): string[] {
    const project = candidate.logicProject;
    const bounce = candidate.bounce;
    switch (candidate.classification) {
        case 'song':
            return [
                project === null
                    ? t('importer.row.noLogic')
                    : t('importer.row.logic', {
                          name: project.name,
                          dayYear: format.value.dayYear(localToday(new Date(project.modifiedAt))),
                      }),
                bounce === null
                    ? t('importer.row.noBounce')
                    : t('importer.row.bounce', { name: bounce.name, version: bounceVersion(bounce) }),
            ];
        case 'matched': {
            const items = [t('importer.row.matchedItems'), project?.name, bounce?.name].filter(
                (item): item is string => item !== undefined,
            );
            return [t('importer.row.matched', { song: candidate.song?.title ?? candidate.title, items: format.value.list(items) })];
        }
        case 'variant':
            return [t('importer.row.variant', { song: candidate.song?.title ?? candidate.variantOf ?? '' })];
        case 'collection':
            return [t('importer.row.collection', { n: candidate.songFolders }, candidate.songFolders)];
        case 'already_imported':
            return [t('importer.row.already', { song: candidate.song?.title ?? candidate.title })];
        case 'empty':
            return [t('importer.row.empty')];
        case 'unreadable':
            return [t('importer.row.unreadable')];
    }
}

function showNew(): void {
    wizard.close();
    void router.push({ path: '/songs', query: { state: 'idea' } });
}

function findFiles(root: LibraryRootView): void {
    wizard.close();
    suggestions.open(root.id);
}

const reportItems = computed(() => {
    const done = report.value;
    if (done === null) {
        return [];
    }
    return [
        { key: 'created', value: done.created },
        { key: 'matched', value: done.matched },
        { key: 'variants', value: done.variants },
        { key: 'links', value: done.linksAdded },
        { key: 'already', value: done.alreadyImported },
    ];
});
</script>

<template>
    <BaseModal v-model:open="open" width="large" :title="t('importer.title')">
        <div class="importer" @keydown="moveBetweenChecks">
            <template v-if="phase !== 'report'">
                <p class="importer__intro">{{ t('importer.intro') }}</p>
                <div class="importer__folder">
                    <span class="importer__folder-label">{{ t('importer.folder') }}</span>
                    <span v-if="folder !== null" class="importer__folder-path" :title="folder">{{ folderLabel(folder) }}</span>
                    <span v-else class="importer__folder-path importer__folder-path--none">{{ t('importer.noFolder') }}</span>
                    <BaseButton size="compact" :variant="folder === null ? 'primary' : 'secondary'" @click="chooseFolder">{{
                        folder === null ? t('importer.chooseFolder') : t('importer.chooseAnother')
                    }}</BaseButton>
                </div>
                <button v-if="parent !== null && phase !== 'importing'" type="button" class="importer__back" @click="back">
                    {{ t('importer.backTo', { folder: folderLabel(parent) }) }}
                </button>

                <p v-if="phase === 'scanning' && folder !== null" class="importer__status" role="status">
                    <span class="importer__spinner" aria-hidden="true" />{{ t('importer.reading', { folder: folderLabel(folder) }) }}
                </p>
                <p v-else-if="phase === 'failed'" class="importer__failure" role="alert">{{ failure }}</p>
                <template v-else-if="preview !== null && (phase === 'preview' || phase === 'importing')">
                    <p v-if="preview.candidates.length === 0" class="importer__status">
                        {{ t('importer.nothing', { folder: folderLabel(preview.folder) }) }}
                    </p>
                    <section
                        v-for="entry in groups"
                        :key="entry.group"
                        class="importer__group"
                        :aria-label="t(`importer.group.${entry.group}`)"
                    >
                        <header class="importer__group-header">
                            <h3 class="importer__group-title">{{ t(`importer.group.${entry.group}`) }}</h3>
                            <span class="importer__group-count tnum">{{ format.number(entry.candidates.length) }}</span>
                            <BaseButton
                                v-if="selectableGroup(entry.group)"
                                class="importer__group-toggle"
                                variant="ghost"
                                size="compact"
                                @click="toggleGroup(entry.candidates)"
                                >{{ allSelected(entry.candidates) ? t('common.selectNone') : t('common.selectAll') }}</BaseButton
                            >
                        </header>
                        <ul class="importer__rows">
                            <li
                                v-for="candidate in entry.candidates"
                                :key="candidate.name"
                                :class="['importer__row', { 'importer__row--off': !isSelectable(candidate.classification) }]"
                            >
                                <BaseCheckbox
                                    v-if="isSelectable(candidate.classification)"
                                    class="importer__check"
                                    :model-value="selection.has(candidate.name)"
                                    :label="rowTitle(candidate)"
                                    @update:model-value="setSelected(candidate, $event)"
                                />
                                <BaseCheckbox
                                    v-else-if="candidate.classification === 'already_imported'"
                                    class="importer__check"
                                    :model-value="true"
                                    :label="rowTitle(candidate)"
                                    disabled
                                />
                                <span v-else class="importer__name">{{ rowTitle(candidate) }}</span>
                                <span class="importer__lines">
                                    <span v-for="line in rowLines(candidate)" :key="line" class="importer__line">{{ line }}</span>
                                </span>
                                <BaseButton
                                    v-if="candidate.classification === 'collection'"
                                    class="importer__collection"
                                    size="compact"
                                    @click="openCollection(candidate)"
                                    >{{ t('importer.importCollection') }}</BaseButton
                                >
                            </li>
                        </ul>
                    </section>
                    <p v-if="preview.truncated" class="importer__note">{{ t('importer.truncated') }}</p>
                    <p class="importer__note">{{ t('importer.note') }}</p>
                </template>
            </template>

            <template v-else-if="report !== null">
                <p class="importer__done">{{ t('importer.report.title') }}</p>
                <dl class="importer__counts">
                    <div v-for="item in reportItems" :key="item.key" class="importer__count">
                        <dt class="importer__count-label">{{ t(`importer.report.${item.key}`) }}</dt>
                        <dd class="importer__count-value tnum">{{ format.number(item.value) }}</dd>
                    </div>
                </dl>
                <CollapsibleRoot v-if="report.failures.length > 0" class="importer__failures">
                    <CollapsibleTrigger class="importer__failures-toggle">
                        <ChevronRight class="importer__failures-chevron" aria-hidden="true" />
                        {{ t('importer.report.failures', { n: report.failures.length }, report.failures.length) }}
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <ul class="importer__failure-list">
                            <li v-for="item in report.failures" :key="item.name" class="importer__failure-item">
                                <span class="importer__name">{{ item.name }}</span>
                                <span class="importer__line">{{
                                    i18n.te(`importer.reason.${item.reason}`) ? t(`importer.reason.${item.reason}`) : item.reason
                                }}</span>
                            </li>
                        </ul>
                    </CollapsibleContent>
                </CollapsibleRoot>
            </template>
        </div>

        <template v-if="phase === 'report' && report !== null" #aside>
            <BaseButton v-if="report.songIds.length + report.linkIds.length > 0" variant="ghost" :disabled="undone" @click="undo">{{
                t('importer.undo')
            }}</BaseButton>
        </template>
        <template #footer>
            <template v-if="phase === 'report' && report !== null">
                <BaseButton v-if="findRoot !== null" @click="findFiles(findRoot)">{{
                    t('importer.report.findFiles', { root: findRoot.name })
                }}</BaseButton>
                <BaseButton v-if="report.created > 0" variant="primary" @click="showNew">{{ t('importer.report.showNew') }}</BaseButton>
                <BaseButton v-else variant="primary" @click="open = false">{{ t('common.done') }}</BaseButton>
            </template>
            <template v-else>
                <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
                <BaseButton
                    v-if="phase === 'preview' || phase === 'importing'"
                    variant="primary"
                    :disabled="chosen.length === 0"
                    :loading="phase === 'importing'"
                    @click="submit"
                    >{{ t('importer.submit', { n: chosen.length }, chosen.length) }}</BaseButton
                >
            </template>
        </template>
    </BaseModal>
</template>

<style scoped>
.importer {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.importer__intro {
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.importer__folder {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    padding-bottom: var(--space-4);
    border-bottom: var(--rule) solid var(--color-rule);
}

.importer__folder-label {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.importer__folder-path {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.importer__folder-path--none {
    color: var(--color-muted);
    font-weight: 400;
}

.importer__back {
    align-self: flex-start;
    padding: 0;
    border: none;
    background: none;
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1.4 var(--font-sleeve);
    cursor: pointer;
}

.importer__back:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.importer__status {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-muted);
}

.importer__spinner {
    width: 0.875rem;
    height: 0.875rem;
    border: 0.125rem solid var(--color-subtle);
    border-top-color: var(--color-ink);
    border-radius: var(--radius-sound);
    animation: importer-spin 0.8s linear infinite;
}

.importer__failure {
    color: var(--color-late);
}

.importer__group {
    display: flex;
    flex-direction: column;
}

.importer__group-header {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    padding-bottom: var(--space-1);
    border-bottom: var(--rule) solid var(--color-rule);
}

.importer__group-title {
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.importer__group-count {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.importer__group-toggle {
    margin-left: auto;
}

.importer__rows {
    display: flex;
    flex-direction: column;
}

.importer__row {
    display: grid;
    grid-template-columns: minmax(0, 14rem) minmax(0, 1fr) auto;
    align-items: baseline;
    gap: var(--space-1) var(--space-4);
    padding: var(--space-2) 0;
    border-bottom: var(--rule) solid var(--color-rule);
}

.importer__row--off .importer__name {
    color: var(--color-muted);
}

.importer__check :deep(.checkbox__label) {
    overflow-wrap: anywhere;
}

.importer__name {
    padding-left: var(--space-6);
    overflow-wrap: anywhere;
}

.importer__lines {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.importer__line {
    color: var(--color-muted);
    font-size: var(--text-meta);
    overflow-wrap: anywhere;
}

.importer__collection {
    align-self: center;
}

.importer__note {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.importer__done {
    font: 400 var(--notes-lede) / 1.5 var(--font-notes);
}

.importer__counts {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--space-3);
}

.importer__count {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
}

.importer__count-label {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.importer__count-value {
    font: 600 var(--text-lead) / 1.2 var(--font-sleeve);
}

.importer__failures-toggle {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 0;
    border: none;
    background: none;
    color: var(--color-late);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
    cursor: pointer;
}

.importer__failures-chevron {
    width: 1rem;
    height: 1rem;
    transition: transform var(--duration-overlay) var(--ease-out);
}

.importer__failures-toggle[data-state='open'] .importer__failures-chevron {
    transform: rotate(90deg);
}

.importer__failure-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-2) 0 0 var(--space-5);
}

.importer__failure-item {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
}

.importer__failure-item .importer__name {
    padding-left: 0;
}

@media (prefers-reduced-motion: reduce) {
    .importer__spinner {
        display: none;
    }
}

@keyframes importer-spin {
    to {
        transform: rotate(1turn);
    }
}

@media (max-width: 52rem) {
    .importer__row {
        grid-template-columns: minmax(0, 1fr);
    }

    .importer__lines {
        padding-left: var(--space-6);
    }

    .importer__collection {
        justify-self: start;
        margin-left: var(--space-6);
    }

    .importer__counts {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}
</style>
