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
import { useClipActions } from '../../../application/useClipActions';
import { useDayFormat } from '../../../application/useDayFormat';
import { useFootageDialogs } from '../../../application/useFootageDialogs';
import { kindNameKey } from '../../../domain/publishing/kinds';
import { postSeriesTitle } from '../../../domain/series/list';

const { t } = useI18n();
const api = useApi();
const actions = useClipActions();
const dialogs = useFootageDialogs();
const format = useDayFormat();
const formId = useId();

const posts = ref<PostView[] | null>(null);
const key = ref<string | null>(null);
const saving = ref(false);
const error = ref<string | null>(null);

const clip = computed(() => dialogs.state.pickingPost);
const open = computed({
    get: () => clip.value !== null,
    set: (value: boolean) => {
        if (!value) {
            dialogs.state.pickingPost = null;
        }
    },
});

watch(clip, async (current) => {
    error.value = null;
    posts.value = null;
    key.value = null;
    if (current === null) {
        return;
    }
    try {
        const view = await api.get('show-publishing', {});
        if (dialogs.state.pickingPost !== current) {
            return;
        }
        posts.value = postChoices(view, current.song?.id ?? null, view.today).filter((post) => post.key !== current.pickedFor?.key);
        key.value = posts.value[0]?.key ?? null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    }
});

const kindName = (post: PostView): string => post.title ?? postSeriesTitle(post) ?? t(kindNameKey(post.kind));

const options = computed<ComboOption[]>(() =>
    (posts.value ?? []).map((post) => ({
        value: post.key,
        label:
            post.song === null
                ? t('footage.pickPost.option', { day: format.value.dayYear(post.day), kind: kindName(post) })
                : t('footage.pickPost.optionSong', { day: format.value.dayYear(post.day), kind: kindName(post), song: post.song.title }),
    })),
);

async function submit(): Promise<void> {
    const current = clip.value;
    const post = (posts.value ?? []).find((entry) => entry.key === key.value);
    if (current === null || post === undefined || saving.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        await actions.pick(current, post.key, post.day);
        dialogs.state.pickingPost = null;
    } catch (failure) {
        error.value = failure instanceof Error ? failure.message : t('common.unexpected');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('footage.pickPost.title', { name: clip === null ? '' : actions.nameOf(clip) })">
        <form :id="formId" class="pick-post" novalidate @submit.prevent="submit">
            <p v-if="posts !== null && posts.length === 0" class="pick-post__none">{{ t('footage.pickPost.none') }}</p>
            <FormField
                v-else
                v-slot="{ id, describedBy, invalid }"
                :label="t('footage.pickPost.field')"
                :hint="t('footage.pickPost.help')"
                :error="error"
            >
                <BaseCombobox
                    :id="id"
                    v-model="key"
                    :options="options"
                    :label="t('footage.pickPost.field')"
                    :invalid="invalid"
                    :described-by="describedBy"
                />
            </FormField>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="key === null">{{
                t('footage.pickPost.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.pick-post {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.pick-post__none {
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}
</style>
