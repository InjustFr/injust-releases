<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PostView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCombobox, { type ComboOption } from '../ui/BaseCombobox.vue';
import BaseModal from '../ui/BaseModal.vue';
import FormField from '../ui/FormField.vue';
import { postChoices } from '../../../domain/footage/pick';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePostActions } from '../../../application/usePostActions';
import { usePublishingDialogs } from '../../../application/usePublishingDialogs';

const { t } = useI18n();
const api = useApi();
const actions = usePostActions();
const dialogs = usePublishingDialogs();
const format = useDayFormat();
const formId = useId();

const posts = ref<PostView[] | null>(null);
const key = ref<string | null>(null);
const saving = ref(false);
const error = ref<string | null>(null);

const post = computed(() => dialogs.state.swapping);
const open = computed({
    get: () => post.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.swapping = null;
        }
    },
});

watch(post, async (current) => {
    error.value = null;
    posts.value = null;
    key.value = null;
    if (current === null) {
        return;
    }
    try {
        const view = await api.get('show-publishing', {});
        if (dialogs.state.swapping !== current) {
            return;
        }
        posts.value = postChoices(view, null, view.today).filter((other) => other.key !== current.key && other.day !== current.day);
        key.value = posts.value.find((other) => other.day > current.day)?.key ?? posts.value[0]?.key ?? null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    }
});

const title = computed(() =>
    post.value === null
        ? ''
        : t('publishing.swap.title', { kind: actions.kindName(post.value), day: format.value.dayYear(post.value.day) }),
);

const options = computed<ComboOption[]>(() =>
    (posts.value ?? []).map((other) => ({
        value: other.key,
        label:
            other.song === null
                ? t('footage.pickPost.option', { day: format.value.dayYear(other.day), kind: actions.kindName(other) })
                : t('footage.pickPost.optionSong', {
                      day: format.value.dayYear(other.day),
                      kind: actions.kindName(other),
                      song: other.song.title,
                  }),
    })),
);

async function submit(): Promise<void> {
    const current = post.value;
    const other = (posts.value ?? []).find((entry) => entry.key === key.value);
    if (current === null || other === undefined || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.swap(current, other);
        dialogs.state.swapping = null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="title">
        <form :id="formId" class="swap-post" novalidate @submit.prevent="submit">
            <p v-if="posts !== null && posts.length === 0" class="swap-post__none">{{ t('publishing.swap.none') }}</p>
            <FormField
                v-else
                v-slot="{ id, describedBy, invalid }"
                :label="t('publishing.swap.field')"
                :hint="t('publishing.swap.help')"
                :error="error"
            >
                <BaseCombobox
                    :id="id"
                    v-model="key"
                    :options="options"
                    :label="t('publishing.swap.field')"
                    :invalid="invalid"
                    :described-by="describedBy"
                />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="key === null">{{
                t('publishing.submit.swap')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.swap-post {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.swap-post__none {
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
