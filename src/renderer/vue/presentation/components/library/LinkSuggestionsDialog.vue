<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { FileType, LinkSuggestionView, LinkSuggestionsView, ReleaseType } from '../../../../../contract/views';
import FileTypeTile from '../files/FileTypeTile.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseModal from '../ui/BaseModal.vue';
import { isVersioned } from '../../../domain/files/kinds';
import { useApi } from '../../../application/useApi';
import { rememberFreshLinks } from '../../../application/useLinkFiles';
import { useLinkSuggestions } from '../../../application/useLinkSuggestions';
import { useToast } from '../../../application/useToast';
import {
    acceptedItems,
    defaultSuggestionSelection,
    songsGainingMasters,
    suggestionGroups,
    type SuggestionGroup,
} from '../../../domain/library/suggestions';
import { baseName, folderCrumbs } from '../../../domain/library/roots';
import { moveBetweenChecks } from '../../ui/roving';

const { t } = useI18n();
const api = useApi();
const router = useRouter();
const toast = useToast();
const dialog = useLinkSuggestions();

const view = ref<LinkSuggestionsView | null>(null);
const rootName = ref('');
const types = ref(new Map<string, ReleaseType>());
const scanning = ref(false);
const saving = ref(false);
const selection = ref(new Set<string>());
let run = 0;

const open = computed({
    get: () => dialog.state.open,
    set: (value: boolean) => {
        dialog.state.open = value;
    },
});

const groups = computed(() => suggestionGroups(view.value?.suggestions ?? []));
const chosen = computed(() => (view.value?.suggestions ?? []).filter((suggestion) => selection.value.has(suggestion.key)).length);

watch(
    () => dialog.state.opened,
    async () => {
        run += 1;
        const current = run;
        const rootId = dialog.state.rootId;
        view.value = null;
        selection.value = new Set();
        if (rootId === null) {
            return;
        }
        scanning.value = true;
        try {
            const library = await api.get('show-library', {});
            rootName.value = library.roots.find((root) => root.id === rootId)?.name ?? '';
            const [found, releases] = await Promise.all([api.get('scan-link-suggestions', { rootId }), api.get('list-releases', {})]);
            if (current !== run) {
                return;
            }
            types.value = new Map(releases.releases.map((release) => [release.id, release.type]));
            rootName.value = found.root.name;
            view.value = found;
            selection.value = defaultSuggestionSelection(found.suggestions);
        } catch (error) {
            if (current === run) {
                toast.failure(error, t('common.unexpected'));
                dialog.state.open = false;
            }
        } finally {
            if (current === run) {
                scanning.value = false;
            }
        }
    },
);

function groupTitle(group: SuggestionGroup): string {
    const type = group.target.type === 'release' ? types.value.get(group.target.id) : undefined;
    return type === undefined
        ? t('suggestions.songGroup', { title: group.target.title })
        : t('suggestions.group', { title: group.target.title, type: t(`releases.types.${type}`) });
}

const fileTypeOf = (suggestion: LinkSuggestionView): FileType =>
    suggestion.kind === 'folder' ? 'folder' : suggestion.kind === 'master' ? 'audio' : 'image';

function kindLabel(suggestion: LinkSuggestionView): string {
    return suggestion.version !== null && isVersioned(suggestion.kind)
        ? t(`files.label.${suggestion.kind}`, { n: suggestion.version })
        : t(`files.kind.${suggestion.kind}`);
}

const location = (suggestion: LinkSuggestionView): string =>
    folderCrumbs(suggestion.path.slice(0, suggestion.path.lastIndexOf('/')), view.value === null ? [] : [view.value.root]).join(' › ');

function setSelected(suggestion: LinkSuggestionView, value: boolean): void {
    const next = new Set(selection.value);
    if (value) {
        next.add(suggestion.key);
    } else {
        next.delete(suggestion.key);
    }
    selection.value = next;
}

const allSelected = (group: SuggestionGroup): boolean => group.suggestions.every((suggestion) => selection.value.has(suggestion.key));

function toggleGroup(group: SuggestionGroup): void {
    const next = new Set(selection.value);
    const select = !allSelected(group);
    for (const suggestion of group.suggestions) {
        if (select) {
            next.add(suggestion.key);
        } else {
            next.delete(suggestion.key);
        }
    }
    selection.value = next;
}

async function finalHint(songIds: readonly string[]): Promise<{ title: string; id: string; masters: number } | null> {
    for (const id of songIds) {
        try {
            const song = await api.get('show-song', { id });
            if (song.finalMasterId === null && song.masters.length > 1) {
                return { title: song.title, id, masters: song.masters.length };
            }
        } catch {
            continue;
        }
    }
    return null;
}

async function submit(): Promise<void> {
    const found = view.value;
    if (found === null || chosen.value === 0 || saving.value) {
        return;
    }
    saving.value = true;
    try {
        const report = await api.change('accept-link-suggestions', { items: acceptedItems(found.suggestions, selection.value) });
        rememberFreshLinks(report.linked.map((link) => link.id));
        const linked = t('suggestions.done', { n: report.linked.length }, report.linked.length);
        const hint = await finalHint(songsGainingMasters(found.suggestions, selection.value));
        dialog.state.open = false;
        if (hint === null) {
            toast.success(linked);
        } else {
            toast.success(`${linked} ${t('suggestions.chooseFinal', { song: hint.title, n: hint.masters })}`, {
                label: t('suggestions.openSong', { song: hint.title }),
                run: () => void router.push(`/songs/${hint.id}`),
            });
        }
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" width="large" :title="t('suggestions.title', { root: rootName })">
        <div class="suggestions" @keydown="moveBetweenChecks">
            <p class="suggestions__intro">{{ t('suggestions.intro') }}</p>
            <p v-if="scanning" class="suggestions__status" role="status">
                <span class="suggestions__spinner" aria-hidden="true" />{{ t('suggestions.looking', { root: rootName }) }}
            </p>
            <template v-else-if="view !== null">
                <p v-if="view.suggestions.length === 0" class="suggestions__empty">{{ t('suggestions.empty', { root: rootName }) }}</p>
                <section v-for="group in groups" :key="group.key" class="suggestions__group" :aria-label="groupTitle(group)">
                    <header class="suggestions__group-header">
                        <h3 class="suggestions__group-title">{{ groupTitle(group) }}</h3>
                        <BaseButton variant="ghost" size="compact" @click="toggleGroup(group)">{{
                            allSelected(group) ? t('common.selectNone') : t('common.selectAll')
                        }}</BaseButton>
                    </header>
                    <ul class="suggestions__rows">
                        <li v-for="suggestion in group.suggestions" :key="suggestion.key" class="suggestions__row">
                            <BaseCheckbox
                                class="suggestions__check"
                                :model-value="selection.has(suggestion.key)"
                                :label="baseName(suggestion.path)"
                                @update:model-value="setSelected(suggestion, $event)"
                            >
                                <template #before>
                                    <FileTypeTile
                                        :file="{
                                            kind: suggestion.kind,
                                            fileType: fileTypeOf(suggestion),
                                            missing: false,
                                            name: baseName(suggestion.path),
                                            isDirectory: suggestion.kind === 'folder',
                                        }"
                                    />
                                </template>
                            </BaseCheckbox>
                            <span class="suggestions__kind">{{ kindLabel(suggestion) }}</span>
                            <span class="suggestions__why">
                                <span>{{ t(`suggestions.reason.${suggestion.reason}`) }}</span>
                                <span class="suggestions__where" :title="suggestion.path">{{ location(suggestion) }}</span>
                            </span>
                        </li>
                    </ul>
                </section>
                <p v-if="view.truncated" class="suggestions__note">{{ t('suggestions.truncated') }}</p>
            </template>
        </div>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton
                v-if="view !== null && view.suggestions.length > 0"
                variant="primary"
                :disabled="chosen === 0"
                :loading="saving"
                @click="submit"
                >{{ t('suggestions.submit', { n: chosen }, chosen) }}</BaseButton
            >
        </template>
    </BaseModal>
</template>

<style scoped>
.suggestions {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.suggestions__intro,
.suggestions__empty {
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.suggestions__status {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-muted);
}

.suggestions__spinner {
    width: 0.875rem;
    height: 0.875rem;
    border: 0.125rem solid var(--color-subtle);
    border-top-color: var(--color-ink);
    border-radius: var(--radius-sound);
    animation: suggestions-spin 0.8s linear infinite;
}

.suggestions__group {
    display: flex;
    flex-direction: column;
}

.suggestions__group-header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    padding-bottom: var(--space-1);
    border-bottom: var(--rule) solid var(--color-rule);
}

.suggestions__group-title {
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.suggestions__rows {
    display: flex;
    flex-direction: column;
}

.suggestions__row {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) 6rem minmax(0, 1fr);
    align-items: center;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-2) 0;
    border-bottom: var(--rule) solid var(--color-rule);
}

.suggestions__check :deep(.checkbox__label) {
    overflow-wrap: anywhere;
}

.suggestions__kind {
    font: 500 var(--text-meta) / 1.4 var(--font-sleeve);
}

.suggestions__why {
    display: flex;
    flex-direction: column;
    min-width: 0;
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.suggestions__where {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.suggestions__note {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

@media (prefers-reduced-motion: reduce) {
    .suggestions__spinner {
        display: none;
    }
}

@keyframes suggestions-spin {
    to {
        transform: rotate(1turn);
    }
}

@media (max-width: 52rem) {
    .suggestions__row {
        grid-template-columns: minmax(0, 1fr);
    }

    .suggestions__kind,
    .suggestions__why {
        padding-left: 3.5rem;
    }
}
</style>
