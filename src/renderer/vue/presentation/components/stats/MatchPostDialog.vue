<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, PostView, StatRowView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseModal from '../ui/BaseModal.vue';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatActions } from '../../../application/useStatActions';
import { useStatText } from '../../../application/useStatText';

const props = defineProps<{ today: DayString }>();

const row = defineModel<StatRowView | null>('row', { required: true });

const { t } = useI18n();
const format = useDayFormat();
const text = useStatText();
const actions = useStatActions();
const formId = useId();

const chosen = ref<string | null>(null);
const saving = ref(false);

const open = computed({
    get: () => row.value !== null,
    set: (value: boolean) => {
        if (!value) {
            row.value = null;
        }
    },
});

const posts = computed<PostView[]>(() => row.value?.suggestions.posts ?? []);

watch(row, (value) => {
    chosen.value = value?.suggestions.posts.length === 1 ? (value.suggestions.posts[0]?.key ?? null) : null;
});

const source = computed(() => (row.value === null ? '' : text.sourceName(row.value.source)));
const day = computed(() => {
    const value = row.value?.day ?? null;
    return value === null ? '' : format.value.day(value, props.today);
});
const caption = computed(() => row.value?.label ?? t('stats.noLabel'));

function pick(post: PostView, value: boolean): void {
    chosen.value = value ? post.key : chosen.value === post.key ? null : chosen.value;
}

async function submit(): Promise<void> {
    const current = row.value;
    const post = posts.value.find((candidate) => candidate.key === chosen.value);
    if (current === null || post === undefined || saving.value) {
        return;
    }
    saving.value = true;
    const done = await actions.match(current, { type: 'post', key: post.key }, text.postText(post, props.today));
    saving.value = false;
    if (done) {
        row.value = null;
    }
}
</script>

<template>
    <BaseModal v-model:open="open" :title="t('stats.matchPost.title')">
        <form :id="formId" class="match-post" novalidate @submit.prevent="submit">
            <p class="match-post__caption">{{ caption }}</p>
            <p class="match-post__lede">{{ t('stats.matchPost.lede', { source, day }) }}</p>
            <p v-if="posts.length === 0" class="match-post__none">{{ t('stats.matchPost.none', { source }) }}</p>
            <ul v-else class="match-post__list" role="list">
                <li v-for="post in posts" :key="post.key" class="match-post__row">
                    <BaseCheckbox
                        :model-value="chosen === post.key"
                        :label="text.postText(post, today)"
                        @update:model-value="pick(post, $event)"
                    />
                </li>
            </ul>
        </form>
        <template #footer>
            <BaseButton @click="open = false">{{ t('common.cancel') }}</BaseButton>
            <BaseButton variant="primary" type="submit" :form="formId" :loading="saving" :disabled="chosen === null">{{
                t('stats.matchPost.submit')
            }}</BaseButton>
        </template>
    </BaseModal>
</template>

<style scoped>
.match-post {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.match-post__caption {
    display: -webkit-box;
    overflow: hidden;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.match-post__lede,
.match-post__none {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
}

.match-post__list {
    display: flex;
    flex-direction: column;
}

.match-post__row {
    display: flex;
    align-items: center;
    min-height: var(--row-min);
    border-top: var(--rule) solid var(--color-rule);
}

.match-post__row:first-child {
    border-top: none;
}
</style>
