<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PostKind, SongSummaryView } from '../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import { clipKindOptions } from '../../footage/kindOptions';
import { useApi } from '../../composables/useApi';
import { useClipActions } from '../../composables/useClipActions';
import { useFootageDialogs } from '../../composables/useFootageDialogs';

const { t } = useI18n();
const api = useApi();
const actions = useClipActions();
const dialogs = useFootageDialogs();
const formId = useId();

const songId = ref<string | null>(null);
const kind = ref<PostKind | null>(null);
const songs = ref<SongSummaryView[]>([]);
const saving = ref(false);
const error = ref<string | null>(null);

const clip = computed(() => dialogs.state.tagging);
const open = computed({
    get: () => clip.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.tagging = null;
        }
    },
});

watch(clip, (current) => {
    error.value = null;
    if (current === null) {
        return;
    }
    kind.value = current.kind;
    songId.value = current.song?.id ?? null;
    void api
        .get('list-songs', {})
        .then((view) => {
            songs.value = view.songs;
        })
        .catch(() => undefined);
});

const songOptions = computed<ComboOption[]>(() => {
    const known = songs.value.map((song) => ({ value: song.id, label: song.title }));
    const current = clip.value?.song ?? null;
    const extra =
        current !== null && !known.some((option) => option.value === current.id) ? [{ value: current.id, label: current.title }] : [];
    return [{ value: null, label: t('footage.tag.noSong') }, ...extra, ...known];
});
const kindOptions = computed(() =>
    clipKindOptions(
        (key) => t(`postKinds.${key}.name`),
        (key) => t(`publishing.kindGroup.${key}`),
        t('footage.tag.notSorted'),
    ),
);

async function submit(): Promise<void> {
    const current = clip.value;
    if (current === null || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.tag(current, songId.value, kind.value);
        dialogs.state.tagging = null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('footage.tag.title', { name: clip === null ? '' : actions.nameOf(clip) })">
        <form :id="formId" class="tag-clip" novalidate @submit.prevent="submit">
            <FormField v-slot="{ id, describedBy, invalid }" :label="t('footage.tag.song')">
                <BaseCombobox
                    :id="id"
                    v-model="songId"
                    :options="songOptions"
                    :label="t('footage.tag.song')"
                    :invalid="invalid"
                    :described-by="describedBy"
                />
            </FormField>
            <FormField v-slot="{ id, describedBy }" :label="t('footage.tag.kind')" :hint="t('footage.tag.help')" :error="error">
                <BaseSelect :id="id" v-model="kind" :options="kindOptions" :label="t('footage.tag.kind')" :aria-describedby="describedBy" />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving">{{ t('footage.tag.submit') }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.tag-clip {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}
</style>
