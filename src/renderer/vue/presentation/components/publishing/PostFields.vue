<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PostKind, PromotionPhase, SongSummaryView } from '../../../../../contract/views';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import FormField from '../ui/FormField.vue';
import NotesInput from '../ui/NotesInput.vue';
import TextInput from '../ui/TextInput.vue';
import { kindGroups, kindNameKey } from '../../../domain/publishing/kinds';
import { POST_NOTES_MAX, POST_TITLE_MAX } from '../../../domain/forms/limits';

const props = defineProps<{
    songs: readonly SongSummaryView[];
    phase: PromotionPhase | null;
    footage: string | null;
    error: string | null;
}>();

const kind = defineModel<PostKind | null>('kind', { required: true });
const songId = defineModel<string | null>('songId', { required: true });
const title = defineModel<string>('title', { required: true });
const notes = defineModel<string>('notes', { required: true });

const { t } = useI18n();

const kindName = (key: PostKind | null): string => t(kindNameKey(key));
const kindOptions = computed<SelectOption<PostKind | null>[]>(() => [
    { value: null, label: t('publishing.field.noKind') },
    ...kindGroups(props.phase).flatMap((group) =>
        group.kinds.map((key) => ({ value: key, label: kindName(key), group: t(`publishing.kindGroup.${group.key}`) })),
    ),
]);
const songOptions = computed<ComboOption[]>(() => [
    { value: null, label: t('publishing.field.noSong') },
    ...props.songs.map((song) => ({ value: song.id, label: song.title })),
]);
const how = computed(() => (kind.value === null ? null : t(`postKinds.${kind.value}.how`)));
</script>

<template>
    <FormField v-slot="{ id, describedBy }" :label="t('publishing.field.kind')">
        <BaseSelect :id="id" v-model="kind" :options="kindOptions" :label="t('publishing.field.kind')" :aria-describedby="describedBy" />
    </FormField>
    <div v-if="how !== null || footage !== null" class="post-fields__how">
        <p v-if="how !== null">{{ how }}</p>
        <p v-if="footage !== null" class="post-fields__footage">{{ footage }}</p>
    </div>
    <FormField v-slot="{ id, describedBy, invalid }" :label="t('publishing.field.song')">
        <BaseCombobox
            :id="id"
            v-model="songId"
            :options="songOptions"
            :label="t('publishing.field.song')"
            :invalid="invalid"
            :described-by="describedBy"
        />
    </FormField>
    <FormField
        v-slot="{ id, describedBy, invalid }"
        :label="t('publishing.field.title')"
        :error="error"
        :hint="t('publishing.edit.titleHelp', { kind: kindName(kind) })"
    >
        <TextInput
            :id="id"
            v-model="title"
            :placeholder="kindName(kind)"
            :invalid="invalid"
            :described-by="describedBy"
            :maxlength="POST_TITLE_MAX"
        />
    </FormField>
    <FormField v-slot="{ id, describedBy, invalid }" :label="t('publishing.field.notes')">
        <NotesInput :id="id" v-model="notes" :invalid="invalid" :described-by="describedBy" :maxlength="POST_NOTES_MAX" />
    </FormField>
</template>

<style scoped>
.post-fields__how {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    max-width: var(--measure);
    margin-top: calc(-1 * var(--space-3));
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.post-fields__footage {
    color: var(--color-muted);
}
</style>
