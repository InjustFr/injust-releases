<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PostKind, SongSummaryView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import { common, KEEP, type Keep } from '../../../domain/footage/bulk';
import { clipKindOptions } from '../../../domain/footage/kindOptions';
import { useApi } from '../../../application/useApi';
import { useClipActions } from '../../../application/useClipActions';
import { useFootageDialogs } from '../../../application/useFootageDialogs';

const { t } = useI18n();
const api = useApi();
const actions = useClipActions();
const dialogs = useFootageDialogs();
const formId = useId();

const songId = ref<string | null>(null);
const kind = ref<PostKind | null | Keep>(null);
const songs = ref<SongSummaryView[]>([]);
const saving = ref(false);
const error = ref<string | null>(null);

const clips = computed(() => dialogs.state.tagging);
const open = computed({
    get: () => clips.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.tagging = null;
        }
    },
});

watch(clips, (current) => {
    error.value = null;
    if (current === null) {
        return;
    }
    kind.value = common(current.map((clip) => clip.kind));
    songId.value = common(current.map((clip) => clip.song?.id ?? null));
    void api
        .get('list-songs', {})
        .then((view) => {
            songs.value = view.songs;
        })
        .catch(() => undefined);
});

const differ = (values: readonly unknown[]): boolean => common(values) === KEEP;

const songOptions = computed<ComboOption[]>(() => {
    const current = clips.value ?? [];
    const known = songs.value.map((song) => ({ value: song.id, label: song.title }));
    const extra = current.flatMap((clip) =>
        clip.song !== null && !known.some((option) => option.value === clip.song?.id)
            ? [{ value: clip.song.id, label: clip.song.title }]
            : [],
    );
    const keep = differ(current.map((clip) => clip.song?.id ?? null)) ? [{ value: KEEP, label: t('footage.tag.keepSong') }] : [];
    return [
        ...keep,
        { value: null, label: t('footage.tag.noSong') },
        ...new Map(extra.map((option) => [option.value, option])).values(),
        ...known,
    ];
});
const kindOptions = computed<SelectOption<PostKind | null | Keep>[]>(() => [
    ...(differ((clips.value ?? []).map((clip) => clip.kind)) ? [{ value: KEEP, label: t('footage.tag.keepKind') }] : []),
    ...clipKindOptions(
        (key) => t(`postKinds.${key}.name`),
        (key) => t(`publishing.kindGroup.${key}`),
        t('footage.tag.notSorted'),
    ),
]);

const title = computed(() => {
    const current = clips.value ?? [];
    const [first] = current;
    return current.length === 1 && first !== undefined
        ? t('footage.tag.title', { name: actions.nameOf(first) })
        : t('footage.tag.titleMany', { n: current.length }, current.length);
});

async function submit(): Promise<void> {
    const current = clips.value;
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
    <BaseModal v-model:open="open" :title="title">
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
