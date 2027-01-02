<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ToggleGroupItem, ToggleGroupRoot } from 'reka-ui';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import BaseButton from '../components/ui/BaseButton.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import PlayDisc, { type DiscState } from '../components/files/PlayDisc.vue';
import SongNotes from '../components/song/SongNotes.vue';
import { fileNote, linkTitle, openLabelKey } from '../../domain/files/fileActions';
import { SONG_CLOSENESSES, SONG_TAKES } from '../../domain/songs/opinions';
import { isTyping } from '../ui/roving';
import { useIdeaReview } from '../../application/useIdeaReview';
import { usePlayer } from '../../application/usePlayer';
import { useReleaseActions } from '../../application/useReleaseActions';
import { useSongActions, type Opinion } from '../../application/useSongActions';

const { t } = useI18n();
const router = useRouter();
const player = usePlayer();
const actions = useSongActions();
const { openFile } = useReleaseActions();

const KEYS = { previous: 'p', next: 'n', close: 'Esc' };

const root = ref<HTMLElement | null>(null);
const heading = ref<HTMLElement | null>(null);
const notes = ref<{ save: () => Promise<boolean> } | null>(null);

const saveNotes = (): Promise<boolean> => notes.value?.save() ?? Promise.resolve(true);
const review = useIdeaReview(saveNotes);
const { ids, index, total, atEnd, song, sound, bounce } = review;

const disc = computed<DiscState>(() => {
    const id = bounce.value?.link.id ?? '';
    return player.loading(id) ? 'loading' : player.playing(id) ? 'playing' : 'final';
});

const bounceName = computed(() => {
    if (sound.value?.kind !== 'play') {
        return '';
    }
    const title = linkTitle(sound.value.file);
    return typeof title === 'string' ? title : t(title.key, { n: title.n });
});

const silent = computed(() => (sound.value === null || sound.value.kind === 'play' ? null : sound.value));
const note = computed(() => {
    const file = silent.value?.unplayable ?? null;
    const found = file === null ? null : fileNote(file);
    return found === null || found.key === 'files.noPreview' ? null : t(found.key);
});

const groups = computed(() => [
    {
        field: 'take' as const,
        current: song.value?.take ?? 'none',
        options: [
            ...SONG_TAKES.map((value, at) => ({ value, label: t(`songs.take.${value}`), key: String(at + 1) })),
            { value: 'none', label: t('songs.take.empty'), key: null },
        ],
    },
    {
        field: 'closeness' as const,
        current: song.value?.closeness ?? 'none',
        options: [
            ...SONG_CLOSENESSES.map((value, at) => ({ value, label: t(`songs.closeness.${value}`), key: String(at + 4) })),
            { value: 'none', label: t('songs.closeness.empty'), key: null },
        ],
    },
]);

function choose(field: Opinion['field'], value: unknown): void {
    const current = song.value;
    if (current === null || typeof value !== 'string' || value === '') {
        return;
    }
    void actions.choose(current, current[field], { field, value: value === 'none' ? null : value } as Opinion);
}

async function close(): Promise<void> {
    if (await saveNotes()) {
        await router.push({ name: 'songs', query: { state: 'idea' } });
    }
}

function focusRoot(): void {
    root.value?.focus({ preventScroll: true });
}

function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
        return;
    }
    if (event.key === 'Escape' && event.target instanceof HTMLTextAreaElement) {
        event.preventDefault();
        focusRoot();
        return;
    }
    if (isTyping(event.target)) {
        return;
    }
    const key = event.key.toLowerCase();
    const digit = Number(/^(?:Digit|Numpad)([1-6])$/.exec(event.code)?.[1] ?? 0);
    if (key === ' ') {
        const pressable = event.target instanceof Element && event.target.closest('button, a, [role="slider"]') !== null;
        if (!pressable && bounce.value !== null) {
            event.preventDefault();
            if (!event.repeat) {
                void player.toggle(bounce.value);
            }
        }
        return;
    }
    if (event.repeat) {
        return;
    }
    if (key === 'escape') {
        void close();
    } else if (key === 'n') {
        void review.next();
    } else if (key === 'p') {
        void review.previous();
    } else if (digit > 0) {
        const group = groups.value[digit > 3 ? 1 : 0];
        if (group !== undefined) {
            choose(group.field, group.options[(digit - 1) % 3]?.value);
        }
    } else {
        return;
    }
    event.preventDefault();
}

watch(index, focusRoot);
watch(
    () => (atEnd.value ? 'end' : song.value?.id),
    (shown) => {
        if (shown !== undefined) {
            document.getElementById('main')?.scrollTo({ top: 0 });
            heading.value?.focus({ preventScroll: true });
        }
    },
    { flush: 'post' },
);

onMounted(() => {
    window.addEventListener('keydown', onKeydown);
    void review.open();
});
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
    <div ref="root" class="review" role="group" :aria-label="t('songs.review.title')" tabindex="-1">
        <template v-if="ids !== null && total === 0">
            <PageHeader :title="t('songs.review.title')" />
            <EmptyState :text="t('songs.review.empty')">
                <BaseButton variant="primary" @click="close">{{ t('songs.review.back') }}</BaseButton>
            </EmptyState>
        </template>

        <template v-else-if="atEnd">
            <PageHeader :title="t('songs.review.title')">
                <template #title>
                    <span ref="heading" class="review__heading" tabindex="-1">{{ t('songs.review.done', { n: total }, total) }}</span>
                </template>
            </PageHeader>
            <div class="review__row">
                <BaseButton aria-keyshortcuts="p" @click="review.previous()">
                    {{ t('songs.review.previous') }} <kbd class="review__key" aria-hidden="true">{{ KEYS.previous }}</kbd>
                </BaseButton>
                <BaseButton variant="primary" aria-keyshortcuts="Escape" @click="close">
                    {{ t('songs.review.close') }} <kbd class="review__key" aria-hidden="true">{{ KEYS.close }}</kbd>
                </BaseButton>
            </div>
        </template>

        <template v-else-if="song !== null">
            <PageHeader :title="song.title" :lede="t('songs.review.position', { n: index + 1, total })">
                <template #title>
                    <span ref="heading" class="review__heading" tabindex="-1">{{ song.title }}</span>
                </template>
            </PageHeader>

            <div v-if="bounce !== null" class="review__row">
                <PlayDisc
                    :state="disc"
                    :label="disc === 'playing' ? t('player.pause') : t('player.play')"
                    size="transport"
                    @press="player.toggle(bounce)"
                />
                <span class="review__name">{{ bounceName }}</span>
            </div>
            <div v-else-if="silent !== null" class="review__silent">
                <p>{{ t(`songs.review.sound.${silent.kind}`, { name: silent.unplayable?.name ?? '' }) }}</p>
                <p v-if="note !== null">{{ note }}</p>
                <div v-if="silent.unplayable !== null || silent.project !== null" class="review__row">
                    <BaseButton v-if="silent.unplayable !== null" @click="openFile(silent.unplayable.id)">
                        {{ t(openLabelKey(silent.unplayable)) }}
                    </BaseButton>
                    <BaseButton v-if="silent.project !== null" @click="openFile(silent.project.id)">
                        {{ t('common.openLogic') }}
                    </BaseButton>
                </div>
            </div>

            <div v-for="group in groups" :key="group.field" class="review__group">
                <span class="review__label" aria-hidden="true">{{ t(`songs.${group.field}.label`) }}</span>
                <ToggleGroupRoot
                    :model-value="group.current"
                    type="single"
                    class="review__choices"
                    :aria-label="t(`songs.${group.field}.label`)"
                    @update:model-value="choose(group.field, $event)"
                >
                    <ToggleGroupItem
                        v-for="option in group.options"
                        :key="option.value"
                        :value="option.value"
                        class="review__choice"
                        :aria-keyshortcuts="option.key ?? undefined"
                    >
                        {{ option.label }}
                        <kbd v-if="option.key !== null" class="review__key" aria-hidden="true">{{ option.key }}</kbd>
                    </ToggleGroupItem>
                </ToggleGroupRoot>
            </div>

            <SongNotes :key="song.id" ref="notes" :song="song" />

            <div class="review__row review__moves">
                <BaseButton :disabled="index === 0" aria-keyshortcuts="p" @click="review.previous()">
                    {{ t('songs.review.previous') }} <kbd class="review__key" aria-hidden="true">{{ KEYS.previous }}</kbd>
                </BaseButton>
                <BaseButton variant="primary" aria-keyshortcuts="n" @click="review.next()">
                    {{ t('songs.review.next') }} <kbd class="review__key" aria-hidden="true">{{ KEYS.next }}</kbd>
                </BaseButton>
                <BaseButton variant="ghost" aria-keyshortcuts="Escape" @click="close">
                    {{ t('songs.review.close') }} <kbd class="review__key" aria-hidden="true">{{ KEYS.close }}</kbd>
                </BaseButton>
            </div>
        </template>
    </div>
</template>

<style scoped>
.review {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    max-width: var(--measure);
    outline: none;
}

.review__heading {
    display: inline-block;
}

.review__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
}

.review__name {
    min-width: 0;
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.review__silent {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    overflow-wrap: anywhere;
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.review__group {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
}

.review__label {
    font: 600 var(--text-section) / 1.3 var(--font-sleeve);
}

.review__choices {
    display: flex;
    flex-wrap: wrap;
    gap: 0.125rem;
    padding: 0.125rem;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
}

.review__choice {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--control-height);
    padding: 0 var(--space-3);
    border: none;
    border-radius: calc(var(--radius-control) - 0.125rem);
    background: transparent;
    color: var(--color-ink);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
    white-space: nowrap;
}

.review__choice:hover {
    background: var(--color-hover);
}

.review__choice[data-state='on'] {
    background: var(--color-selected);
    font-weight: 600;
}

.review__key {
    padding: 0 0.25rem;
    border: var(--rule) solid currentcolor;
    border-radius: var(--radius-tag);
    font: 500 var(--text-small) / 1.4 var(--font-sleeve);
    opacity: 0.75;
}
</style>
