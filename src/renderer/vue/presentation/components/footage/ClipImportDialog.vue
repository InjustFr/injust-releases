<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ClipImportPreviewView, ClipImportReportView, ClipImportRowView, PostKind } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import ClipFacts from './ClipFacts.vue';
import { common, KEEP, type Keep } from '../../../domain/footage/bulk';
import { importFiles, initialChoice, libraryRows, newRows, tagTicked, type ImportChoice } from '../../../domain/footage/importRows';
import { selectKey } from '../../../domain/ui/selection';
import { clipKindOptions } from '../../../domain/footage/kindOptions';
import { undoImport } from '../../../domain/footage/undo';
import { moveBetweenChecks } from '../../ui/roving';
import { rememberFreshLinks } from '../../../application/useLinkFiles';
import { useApi } from '../../../application/useApi';
import { useClipActions } from '../../../application/useClipActions';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFootageDialogs } from '../../../application/useFootageDialogs';
import { useToast } from '../../../application/useToast';

type Phase = 'choose' | 'scanning' | 'preview' | 'failed' | 'importing' | 'report';

const { t } = useI18n();
const api = useApi();
const router = useRouter();
const toast = useToast();
const format = useDayFormat();
const dialogs = useFootageDialogs();
const actions = useClipActions();

const phase = ref<Phase>('choose');
const folder = ref<string | null>(null);
const preview = ref<ClipImportPreviewView | null>(null);
const choice = ref<ImportChoice>({ selected: new Set(), tags: new Map() });
const linkFolder = ref(true);
const showLibrary = ref(false);
const report = ref<ClipImportReportView | null>(null);
const failure = ref<string | null>(null);
const undone = ref(false);
let run = 0;
let anchor: string | null = null;
let range = false;

const request = computed(() => dialogs.state.importing);
const open = computed({
    get: () => request.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.importing = null;
        }
    },
});

const fail = (error: unknown): string => (error instanceof Error && error.message !== '' ? error.message : t('common.unexpected'));

watch(
    () => request.value?.opened,
    async () => {
        const current = request.value;
        run += 1;
        phase.value = 'choose';
        preview.value = null;
        report.value = null;
        failure.value = null;
        undone.value = false;
        showLibrary.value = false;
        linkFolder.value = true;
        folder.value = current?.folder ?? null;
        if (current === null) {
            return;
        }
        if (folder.value === null) {
            await chooseFolder();
        } else {
            await scan(folder.value);
        }
    },
);

async function scan(path: string): Promise<void> {
    const current = request.value;
    if (current === null) {
        return;
    }
    run += 1;
    const mine = run;
    phase.value = 'scanning';
    failure.value = null;
    try {
        const found = await api.get('preview-clip-import', { target: current.target, folder: path });
        if (mine !== run) {
            return;
        }
        preview.value = found;
        choice.value = initialChoice(found.rows);
        phase.value = 'preview';
    } catch (error) {
        if (mine === run) {
            failure.value = fail(error);
            phase.value = 'failed';
        }
    }
}

async function chooseFolder(): Promise<void> {
    try {
        const picked = await api.act('choose-paths', { purpose: 'footage-folder' });
        const path = picked.paths[0];
        if (picked.canceled || path === undefined) {
            return;
        }
        folder.value = path;
        await scan(path);
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    }
}

const fresh = computed(() => newRows(preview.value?.rows ?? []));
const known = computed(() => libraryRows(preview.value?.rows ?? []));
const files = computed(() => importFiles(preview.value?.rows ?? [], choice.value));
const allSelected = computed(() => fresh.value.length > 0 && fresh.value.every((row) => choice.value.selected.has(row.path)));
const offerFolderLink = computed(() => preview.value !== null && preview.value.target.type !== 'song' && !preview.value.folderLinked);

const songChoices = (): { value: string | null; label: string }[] => [
    { value: null, label: t('footage.tag.noSong') },
    ...(preview.value?.songs ?? []).map((song) => ({ value: song.id, label: song.title })),
];
const songOptions = computed<SelectOption<string | null>[]>(songChoices);
const kindOptions = computed(() =>
    clipKindOptions(
        (key) => t(`postKinds.${key}.name`),
        (key) => t(`publishing.kindGroup.${key}`),
        t('footage.tag.notSorted'),
    ),
);

function noteRange(event: MouseEvent): void {
    range = event.shiftKey;
}

function setSelected(row: ClipImportRowView, value: boolean): void {
    const next = selectKey(
        { keys: choice.value.selected, anchor },
        fresh.value.map((entry) => entry.path),
        row.path,
        value,
        range,
    );
    anchor = next.anchor;
    range = false;
    choice.value = { ...choice.value, selected: new Set(next.keys) };
}

const ticked = computed(() => fresh.value.filter((row) => choice.value.selected.has(row.path)));
const tickedSong = computed(() => common(ticked.value.map((row) => tagsOf(row).songId)));
const tickedKind = computed(() => common(ticked.value.map((row) => tagsOf(row).kind)));
const bulkSongOptions = computed<SelectOption<string | null>[]>(() => [
    { value: KEEP, label: t('footage.import.eachOwn') },
    ...songChoices(),
]);
const bulkKindOptions = computed<SelectOption<PostKind | null | Keep>[]>(() => [
    { value: KEEP, label: t('footage.import.eachOwn') },
    ...kindOptions.value,
]);

function setTickedSong(songId: string | null): void {
    if (songId !== KEEP) {
        choice.value = tagTicked(choice.value, 'songId', songId);
    }
}

function setTickedKind(kind: PostKind | null | Keep): void {
    if (kind !== KEEP) {
        choice.value = tagTicked(choice.value, 'kind', kind);
    }
}

function selectAll(value: boolean): void {
    anchor = null;
    choice.value = { ...choice.value, selected: new Set(value ? fresh.value.map((row) => row.path) : []) };
}

const tagsOf = (row: ClipImportRowView) => choice.value.tags.get(row.path) ?? { songId: null, kind: null };

function setSong(row: ClipImportRowView, songId: string | null): void {
    const tags = new Map(choice.value.tags);
    tags.set(row.path, { ...tagsOf(row), songId });
    choice.value = { ...choice.value, tags };
}

function setKind(row: ClipImportRowView, kind: PostKind | null): void {
    const tags = new Map(choice.value.tags);
    tags.set(row.path, { ...tagsOf(row), kind });
    choice.value = { ...choice.value, tags };
}

async function submit(): Promise<void> {
    const current = request.value;
    const path = preview.value?.folder ?? null;
    if (current === null || path === null || files.value.length === 0 || phase.value !== 'preview') {
        return;
    }
    phase.value = 'importing';
    try {
        const done = await api.change('import-clips', {
            target: current.target,
            folder: path,
            files: files.value,
            linkFolder: offerFolderLink.value && linkFolder.value,
        });
        report.value = done;
        rememberFreshLinks(done.linkIds);
        phase.value = 'report';
        const undo = undoImport(done);
        toast.success(
            t('footage.import.toast', { n: done.imported }, done.imported),
            undo === null ? null : { label: t('common.undo'), run: undoNow },
        );
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
        phase.value = 'preview';
    }
}

async function undoNow(): Promise<void> {
    const done = report.value;
    const undo = done === null ? null : undoImport(done);
    if (undo === null || undone.value) {
        return;
    }
    undone.value = true;
    try {
        await actions.run(undo);
        dialogs.state.importing = null;
        toast.success(t('footage.import.undone'));
    } catch (error) {
        undone.value = false;
        toast.failure(error, t('common.unexpected'));
    }
}

function showClips(): void {
    dialogs.state.importing = null;
    void router.push({ path: '/publishing', query: { tab: 'footage' } });
}

const reportItems = computed(() => {
    const done = report.value;
    return done === null
        ? []
        : [
              { key: 'imported', value: done.imported },
              { key: 'inLibrary', value: done.inLibrary },
              { key: 'skipped', value: done.skipped.length },
          ];
});
</script>

<template>
    <BaseModal v-model:open="open" width="large" :title="t('footage.import.title', { target: request?.label ?? '' })">
        <div class="clip-import" @keydown="moveBetweenChecks">
            <template v-if="phase !== 'report'">
                <div class="clip-import__folder">
                    <span v-if="preview !== null" class="clip-import__folder-path" :title="preview.folder">{{
                        preview.displayFolder
                    }}</span>
                    <span v-else-if="folder !== null" class="clip-import__folder-path" :title="folder">{{ folder }}</span>
                    <BaseButton
                        size="compact"
                        :variant="folder === null ? 'primary' : 'secondary'"
                        :disabled="phase === 'importing'"
                        @click="chooseFolder"
                        >{{ folder === null ? t('footage.import.chooseFolder') : t('footage.import.chooseAnother') }}</BaseButton
                    >
                </div>
                <p v-if="phase === 'scanning'" class="clip-import__status" role="status">
                    {{ t('footage.import.reading', { folder: folder ?? '' }) }}
                </p>
                <p v-else-if="phase === 'failed'" class="clip-import__failure" role="alert">{{ failure }}</p>
                <template v-else-if="preview !== null && (phase === 'preview' || phase === 'importing')">
                    <p class="clip-import__lede">
                        {{
                            fresh.length + known.length === 0
                                ? t('footage.import.none')
                                : t('footage.import.lede', { n: fresh.length + known.length }, fresh.length + known.length)
                        }}
                    </p>
                    <BaseCheckbox v-if="offerFolderLink" v-model="linkFolder" :label="t('footage.import.linkFolder')" />
                    <section v-if="fresh.length > 0" class="clip-import__group" :aria-label="t('footage.import.new')">
                        <header class="clip-import__group-header">
                            <h3 class="clip-import__group-title">{{ t('footage.import.new') }}</h3>
                            <span class="clip-import__group-count tnum">{{ format.number(fresh.length) }}</span>
                            <BaseButton class="clip-import__toggle" variant="ghost" size="compact" @click="selectAll(!allSelected)">{{
                                allSelected ? t('common.selectNone') : t('common.selectAll')
                            }}</BaseButton>
                        </header>
                        <div v-if="ticked.length > 1" class="clip-import__bulk" data-import-bulk>
                            <span class="clip-import__bulk-label">{{
                                t('footage.import.forTicked', { n: ticked.length }, ticked.length)
                            }}</span>
                            <span class="clip-import__field">
                                <BaseSelect
                                    :model-value="tickedSong"
                                    :options="bulkSongOptions"
                                    :label="t('footage.import.tickedSong')"
                                    @update:model-value="setTickedSong"
                                />
                            </span>
                            <span class="clip-import__field">
                                <BaseSelect
                                    :model-value="tickedKind"
                                    :options="bulkKindOptions"
                                    :label="t('footage.import.tickedKind')"
                                    @update:model-value="setTickedKind"
                                />
                            </span>
                        </div>
                        <ul class="clip-import__rows" role="list">
                            <li v-for="row in fresh" :key="row.path" class="clip-import__row" @click.capture="noteRange">
                                <span class="clip-import__main">
                                    <BaseCheckbox
                                        class="clip-import__check"
                                        :model-value="choice.selected.has(row.path)"
                                        :label="row.path"
                                        @update:model-value="setSelected(row, $event)"
                                    />
                                    <ClipFacts class="clip-import__facts" :probe="row.probe" />
                                </span>
                                <span class="clip-import__tags">
                                    <span class="clip-import__field">
                                        <BaseSelect
                                            :model-value="tagsOf(row).songId"
                                            :options="songOptions"
                                            :label="t('footage.import.song', { name: row.path })"
                                            @update:model-value="setSong(row, $event)"
                                        />
                                    </span>
                                    <span class="clip-import__field">
                                        <BaseSelect
                                            :model-value="tagsOf(row).kind"
                                            :options="kindOptions"
                                            :label="t('footage.import.kind', { name: row.path })"
                                            @update:model-value="setKind(row, $event)"
                                        />
                                    </span>
                                </span>
                            </li>
                        </ul>
                    </section>
                    <section v-if="known.length > 0" class="clip-import__group" :aria-label="t('footage.import.inLibrary')">
                        <header class="clip-import__group-header">
                            <h3 class="clip-import__group-title">{{ t('footage.import.inLibrary') }}</h3>
                            <span class="clip-import__group-count tnum">{{ format.number(known.length) }}</span>
                            <BaseButton
                                class="clip-import__toggle"
                                variant="ghost"
                                size="compact"
                                :aria-expanded="showLibrary"
                                @click="showLibrary = !showLibrary"
                                >{{ showLibrary ? t('common.hide') : t('common.show') }}</BaseButton
                            >
                        </header>
                        <ul v-if="showLibrary" class="clip-import__rows" role="list">
                            <li v-for="row in known" :key="row.path" class="clip-import__known">
                                <span class="clip-import__name">{{ row.path }}</span>
                                <span class="clip-import__line">{{
                                    row.inLibraryAs === null
                                        ? t('footage.import.inLibrary')
                                        : row.inLibraryAs.shoot !== null
                                          ? t('footage.import.inLibraryAsShoot', { day: format.dayYear(row.inLibraryAs.shoot) })
                                          : t('footage.import.inLibraryAs', { target: row.inLibraryAs.target })
                                }}</span>
                            </li>
                        </ul>
                    </section>
                    <p v-if="preview.truncated" class="clip-import__note">{{ t('footage.import.truncated') }}</p>
                </template>
            </template>

            <template v-else-if="report !== null">
                <p class="clip-import__done">{{ t('footage.import.report', { n: report.imported }, report.imported) }}</p>
                <dl class="clip-import__counts">
                    <div v-for="item in reportItems" :key="item.key" class="clip-import__count">
                        <dt class="clip-import__count-label">{{ t(`footage.import.counts.${item.key}`) }}</dt>
                        <dd class="clip-import__count-value tnum">{{ format.number(item.value) }}</dd>
                    </div>
                </dl>
                <ul v-if="report.skipped.length > 0" class="clip-import__skipped" role="list">
                    <li v-for="item in report.skipped" :key="item.path" class="clip-import__known">
                        <span class="clip-import__name">{{ item.path }}</span>
                        <span class="clip-import__line">{{ t(`footage.skipped.${item.reason}`) }}</span>
                    </li>
                </ul>
            </template>
        </div>

        <template #aside>
            <BaseButton
                v-if="phase === 'report' && report !== null && report.linkIds.length > 0"
                variant="ghost"
                :disabled="undone"
                @click="undoNow"
                >{{ t('footage.import.undo') }}</BaseButton
            >
            <span v-else-if="phase !== 'report'" class="clip-import__safe">{{ t('footage.import.safe') }}</span>
        </template>
        <template #footer>
            <template v-if="phase === 'report'">
                <BaseButton @click="open = false">{{ t('common.done') }}</BaseButton>
                <BaseButton variant="primary" @click="showClips">{{ t('footage.import.showClips') }}</BaseButton>
            </template>
            <template v-else>
                <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
                <BaseButton
                    v-if="phase === 'preview' || phase === 'importing'"
                    variant="primary"
                    :disabled="files.length === 0"
                    :loading="phase === 'importing'"
                    @click="submit"
                    >{{ t('footage.import.submit', { n: files.length }, files.length) }}</BaseButton
                >
            </template>
        </template>
    </BaseModal>
</template>

<style scoped>
.clip-import {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.clip-import__folder {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    padding-bottom: var(--space-4);
    border-bottom: var(--rule) solid var(--color-rule);
}

.clip-import__folder-path {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.clip-import__lede,
.clip-import__done {
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.clip-import__status,
.clip-import__note,
.clip-import__safe {
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.clip-import__failure {
    color: var(--color-late);
}

.clip-import__group {
    display: flex;
    flex-direction: column;
}

.clip-import__group-header {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    padding-bottom: var(--space-1);
    border-bottom: var(--rule) solid var(--color-rule);
}

.clip-import__group-title {
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.clip-import__group-count {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.clip-import__toggle {
    margin-left: auto;
}

.clip-import__bulk {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    padding: var(--space-2) 0;
    border-bottom: var(--rule) solid var(--color-rule);
}

.clip-import__bulk-label {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.clip-import__rows,
.clip-import__skipped {
    display: flex;
    flex-direction: column;
}

.clip-import__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 24rem);
    align-items: center;
    gap: var(--space-2) var(--space-4);
    padding: var(--space-2) 0;
    border-bottom: var(--rule) solid var(--color-rule);
}

.clip-import__main {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.clip-import__check :deep(.checkbox__label) {
    overflow-wrap: anywhere;
}

.clip-import__facts {
    padding-left: calc(1rem + var(--space-2));
}

.clip-import__tags {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
    min-width: 0;
}

.clip-import__field {
    min-width: 0;
}

.clip-import__field :deep(.select) {
    width: 100%;
    min-width: 0;
}

.clip-import__known {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-2) 0;
    border-bottom: var(--rule) solid var(--color-rule);
}

.clip-import__name {
    overflow-wrap: anywhere;
}

.clip-import__line {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.clip-import__counts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-3);
}

.clip-import__count {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
}

.clip-import__count-label {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.clip-import__count-value {
    font: 600 var(--text-lead) / 1.2 var(--font-sleeve);
}

@media (max-width: 52rem) {
    .clip-import__row {
        grid-template-columns: minmax(0, 1fr);
    }

    .clip-import__tags {
        padding-left: calc(1rem + var(--space-2));
    }
}
</style>
