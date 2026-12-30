<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { Check, ChevronDown } from '@lucide/vue';
import {
    ComboboxAnchor,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxItemIndicator,
    ComboboxPortal,
    ComboboxRoot,
    ComboboxTrigger,
    ComboboxViewport,
} from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { ReleaseSummaryView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { searchable } from '../../../domain/releases/addSongs';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFieldErrors } from '../../../i18n/useFieldErrors';
import { useReleasePage } from '../../../application/useReleasePage';
import { useToast } from '../../../application/useToast';

const PARENT_ERRORS = [
    'release.parent_not_ep_or_album',
    'release.only_singles_have_parents',
    'release.single_has_no_tracks',
    'release.song_already_single',
    'release.single_not_before_parent',
    'track.not_on_release',
];

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const format = useDayFormat();
const page = useReleasePage();
const formId = useId();

const parents = ref<ReleaseSummaryView[]>([]);
const parentId = ref<string | null>(null);
const query = ref('');
const saving = ref(false);
const fields = useFieldErrors<'parentId'>((error) => (PARENT_ERRORS.includes(error.type) ? 'parentId' : null));

const release = computed(() => page.release.value);
const open = computed({
    get: () => page.dialogs.attaching,
    set: (value: boolean) => {
        page.dialogs.attaching = value;
    },
});

watch(open, async (value) => {
    if (!value) {
        return;
    }
    fields.clear();
    parentId.value = null;
    query.value = '';
    try {
        const list = await api.get('list-releases', {});
        parents.value = list.releases.filter((candidate) => candidate.type !== 'single' && candidate.id !== release.value?.parent?.id);
    } catch {
        parents.value = [];
    }
});

const options = computed(() => {
    const wanted = searchable(query.value);
    return parents.value.filter((candidate) => wanted === '' || searchable(candidate.title).includes(wanted));
});

const describe = (candidate: ReleaseSummaryView): string =>
    candidate.releaseOn === null
        ? t(`releases.types.${candidate.type}`)
        : t('releases.typeDate', { type: t(`releases.types.${candidate.type}`), dayYear: format.value.dayYear(candidate.releaseOn) });

const display = (value: unknown): string => parents.value.find((candidate) => candidate.id === value)?.title ?? '';

async function submit(): Promise<void> {
    const current = release.value;
    const chosen = parents.value.find((candidate) => candidate.id === parentId.value);
    if (current === null || chosen === undefined || saving.value) {
        return;
    }
    saving.value = true;
    fields.clear();
    try {
        await api.change('attach-single', { id: current.id, parentId: chosen.id });
        open.value = false;
        toast.success(t('release.attachDialog.done', { single: current.title, parent: chosen.title }));
    } catch (error) {
        if (!fields.capture(error)) {
            toast.failure(error, t('common.unexpected'));
        }
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('release.attachDialog.title', { single: release?.title ?? '' })">
        <form :id="formId" class="attach" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('release.attachDialog.field')" :error="fields.of('parentId')">
                <ComboboxRoot v-model="parentId" ignore-filter :reset-search-term-on-blur="false">
                    <ComboboxAnchor :class="['control', 'attach__field', { 'attach__field--invalid': invalid }]">
                        <ComboboxInput
                            :id="id"
                            v-model="query"
                            class="attach__input"
                            :placeholder="t('release.attachDialog.placeholder')"
                            :display-value="display"
                            :aria-describedby="describedBy"
                            :aria-invalid="invalid || undefined"
                        />
                        <ComboboxTrigger class="attach__trigger" :aria-label="t('release.attachDialog.field')">
                            <ChevronDown class="attach__chevron" aria-hidden="true" />
                        </ComboboxTrigger>
                    </ComboboxAnchor>
                    <ComboboxPortal>
                        <ComboboxContent
                            class="popover attach__content"
                            position="popper"
                            :side-offset="4"
                            align="start"
                            @mousedown.prevent
                        >
                            <ComboboxViewport>
                                <ComboboxEmpty class="attach__empty">{{ t('release.attachDialog.empty') }}</ComboboxEmpty>
                                <ComboboxItem
                                    v-for="candidate in options"
                                    :key="candidate.id"
                                    :value="candidate.id"
                                    :text-value="candidate.title"
                                    class="popover__item attach__item"
                                >
                                    <span class="attach__option">
                                        <span>{{ candidate.title }}</span>
                                        <span class="attach__meta">{{ describe(candidate) }}</span>
                                    </span>
                                    <ComboboxItemIndicator class="popover__hint"
                                        ><Check class="attach__check" aria-hidden="true"
                                    /></ComboboxItemIndicator>
                                </ComboboxItem>
                            </ComboboxViewport>
                        </ComboboxContent>
                    </ComboboxPortal>
                </ComboboxRoot>
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="parentId === null">{{
                t('release.attachDialog.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.attach {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.attach__field {
    gap: var(--space-2);
    width: 100%;
}

.attach__field--invalid {
    border-color: var(--color-late-mark);
}

.attach__field:focus-within {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.attach__input {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: none;
    background: transparent;
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
    outline: none;
}

.attach__input::placeholder {
    color: var(--color-muted);
}

.attach__trigger {
    display: inline-flex;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-muted);
}

.attach__chevron {
    width: 1rem;
    height: 1rem;
}
</style>

<style>
.attach__content {
    width: var(--reka-combobox-trigger-width);
    max-height: min(18rem, var(--reka-combobox-content-available-height));
    overflow-y: auto;
}

.attach__item {
    min-height: 2.5rem;
}

.attach__option {
    display: flex;
    flex-direction: column;
    padding: var(--space-1) 0;
}

.attach__meta {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.3 var(--font-sleeve);
}

.attach__item[data-highlighted] .attach__meta {
    color: inherit;
}

.attach__check {
    width: 0.875rem;
    height: 0.875rem;
}

.attach__empty {
    padding: var(--space-2) var(--space-3);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.5 var(--font-notes);
}
</style>
