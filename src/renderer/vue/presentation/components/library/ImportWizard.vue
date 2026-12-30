<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ChevronRight } from '@lucide/vue';
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger } from 'reka-ui';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ImportCandidateView, ImportPreviewView, ImportReportView, LibraryRootView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseModal from '../ui/BaseModal.vue';
import { localToday } from '../../../domain/dates/days';
import { isVersioned } from '../../../domain/files/kinds';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { forgetFreshSongs, rememberFreshSongs, useImportWizard } from '../../../application/useImportWizard';
import { rememberFreshLinks } from '../../../application/useLinkFiles';
import { useLinkSuggestions } from '../../../application/useLinkSuggestions';
import { useToast } from '../../../application/useToast';
import {
    defaultImportRoot,
    defaultSelection,
    importGroups,
    isSelectable,
    selectedNames,
    suggestionRoot,
    type ImportGroup,
} from '../../../domain/library/importGroups';
import { folderCrumbs } from '../../../domain/library/roots';
import { moveBetweenChecks } from '../../ui/roving';

type Phase = 'choose' | 'scanning' | 'preview' | 'failed' | 'importing' | 'report';

const i18n = useI18n();
const { t } = i18n;
const api = useApi();
const router = useRouter();
const toast = useToast();
const format = useDayFormat();
const wizard = useImportWizard();
const suggestions = useLinkSuggestions();

const phase = ref<Phase>('choose');
const roots = ref<LibraryRootView[]>([]);
const trail = ref<string[]>([]);
const preview = ref<ImportPreviewView | null>(null);
const selection = ref(new Set<string>());
const report = ref<ImportReportView | null>(null);
const failure = ref<string | null>(null);
const undone = ref(false);
let run = 0;

const open = computed({
    get: () => wizard.state.open,
    set: (value: boolean) => {
        if (!value) {
            wizard.close();
        }
    },
});

const folder = computed(() => trail.value.at(-1) ?? null);
const parent = computed(() => trail.value.at(-2) ?? null);
const folderLabel = (path: string): string => folderCrumbs(path, roots.value).join(' › ');
const groups = computed(() => importGroups(preview.value?.candidates ?? []));
const chosen = computed(() => selectedNames(preview.value?.candidates ?? [], selection.value));
const findRoot = computed(() => suggestionRoot(roots.value, trail.value[0] ?? null));

const fail = (error: unknown): string => (error instanceof Error && error.message !== '' ? error.message : t('common.unexpected'));

watch(
    () => wizard.state.opened,
    async () => {
        run += 1;
        const current = run;
        phase.value = 'choose';
        preview.value = null;
        report.value = null;
        failure.value = null;
        undone.value = false;
        trail.value = [];
        try {
            roots.value = (await api.get('show-library', {})).roots;
        } catch {
            roots.value = [];
        }
        if (current !== run) {
            return;
        }
        const start = wizard.state.folder ?? defaultImportRoot(roots.value)?.path ?? null;
        if (start !== null) {
            trail.value = [start];
            await scan(start);
        }
    },
);

async function scan(path: string): Promise<void> {
    const current = run;
    phase.value = 'scanning';
    failure.value = null;
    try {
        const found = await api.get('preview-song-folder-import', { folder: path });
        if (current !== run) {
            return;
        }
        preview.value = found;
        selection.value = defaultSelection(found.candidates);
        phase.value = 'preview';
    } catch (error) {
        if (current === run) {
            failure.value = fail(error);
            phase.value = 'failed';
        }
    }
}

async function chooseFolder(): Promise<void> {
    try {
        const picked = await api.act('choose-paths', { purpose: 'import-folder' });
        const path = picked.paths[0];
        if (picked.canceled || path === undefined) {
            return;
        }
        trail.value = [path];
        await scan(path);
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    }
}

function openCollection(candidate: ImportCandidateView): void {
    trail.value = [...trail.value, candidate.path];
    void scan(candidate.path);
}

function back(): void {
    trail.value = trail.value.slice(0, -1);
    const previous = trail.value.at(-1);
    if (previous !== undefined) {
        void scan(previous);
    }
}

function setSelected(candidate: ImportCandidateView, value: boolean): void {
    const next = new Set(selection.value);
    if (value) {
        next.add(candidate.name);
    } else {
        next.delete(candidate.name);
    }
    selection.value = next;
}

function allSelected(candidates: readonly ImportCandidateView[]): boolean {
    return candidates.every((candidate) => selection.value.has(candidate.name));
}

function toggleGroup(candidates: readonly ImportCandidateView[]): void {
    const next = new Set(selection.value);
    const select = !allSelected(candidates);
    for (const candidate of candidates) {
        if (select) {
            next.add(candidate.name);
        } else {
            next.delete(candidate.name);
        }
    }
    selection.value = next;
}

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

async function submit(): Promise<void> {
    const path = folder.value;
    if (path === null || chosen.value.length === 0 || phase.value !== 'preview') {
        return;
    }
    phase.value = 'importing';
    try {
        const done = await api.change('import-song-folders', { folder: path, names: chosen.value });
        report.value = done;
        rememberFreshSongs(done.songIds);
        rememberFreshLinks(done.linkIds);
        phase.value = 'report';
        toast.success(
            t('importer.toast.text', {
                songs: t('importer.toast.songs', { n: done.created }, done.created),
                files: t('importer.toast.files', { n: done.linksAdded }, done.linksAdded),
            }),
            done.songIds.length + done.linkIds.length > 0 ? { label: t('common.undo'), run: undo } : null,
        );
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
        phase.value = 'preview';
    }
}

async function undo(): Promise<void> {
    const done = report.value;
    if (done === null || undone.value) {
        return;
    }
    undone.value = true;
    try {
        await api.change('undo-song-folder-import', { songIds: done.songIds, linkIds: done.linkIds });
        forgetFreshSongs(done.songIds);
        wizard.close();
        toast.success(t('importer.undone', { n: done.songIds.length }, done.songIds.length));
    } catch (error) {
        undone.value = false;
        toast.failure(error, t('common.unexpected'));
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
