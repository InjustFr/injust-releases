<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PostView, PromotionPhase, PublishingView } from '../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import PostRow from './PostRow.vue';
import { sentenceCase } from '../../dates/days';
import { entryKey, postGroups, visiblePosts, type PostWeek } from '../../publishing/groups';
import type { Ink } from '../../songs/ink';
import { useDayFormat } from '../../composables/useDayFormat';

const props = defineProps<{
    view: PublishingView;
    inks: ReadonlyMap<string, Ink>;
    covers: ReadonlyMap<string, string | null>;
    phases: ReadonlyMap<string, PromotionPhase>;
    nothingBefore: string | null;
}>();

const { t } = useI18n();
const format = useDayFormat();

const showMissed = ref(false);
const showLater = ref(false);
const active = ref<string | null>(null);

const groups = computed(() => postGroups(props.view));
const today = computed(() => props.view.today);
const visible = computed(() => visiblePosts(groups.value, showMissed.value, showLater.value));
const focusKey = computed(() => {
    const keys = visible.value.map((post) => post.key);
    return keys.includes(active.value ?? '') ? active.value : (keys[0] ?? null);
});

const phaseOf = (post: PostView): PromotionPhase | null => (post.song === null ? null : (props.phases.get(post.song.id) ?? null));
const releaseNames = (releases: readonly { title: string }[]): string => format.value.list(releases.map((release) => release.title));
const releaseHeader = (day: string, releases: readonly { title: string }[]): string =>
    t(day === today.value ? 'publishing.releaseDayToday' : 'publishing.releaseDay', {
        longDate: sentenceCase(format.value.longDate(day)),
        releases: releaseNames(releases),
    });

const weekTitle = (week: PostWeek, which: 'this' | 'next' | 'later'): string => {
    const day = format.value.day(week.weekEnd, today.value);
    return which === 'this'
        ? t('next.thisWeek', { day })
        : which === 'next'
          ? t('next.nextWeek', { day })
          : t('publishing.weekOf', { day });
};

const nearWeeks = computed(() => [
    { week: groups.value.thisWeek, which: 'this' as const },
    { week: groups.value.nextWeek, which: 'next' as const },
]);

const missedCount = computed(() => groups.value.missed.length);
const empty = computed(
    () =>
        groups.value.thisWeek.entries.length +
            groups.value.nextWeek.entries.length +
            groups.value.later.length +
            groups.value.late.length +
            missedCount.value ===
        0,
);

function moveFocus(event: KeyboardEvent): void {
    const target = event.target;
    if (
        !(target instanceof HTMLElement) ||
        !target.hasAttribute('data-post-row') ||
        (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
    ) {
        return;
    }
    const container = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const all = [...(container?.querySelectorAll<HTMLElement>('[data-post-row]') ?? [])];
    const next = all[all.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (next !== undefined) {
        event.preventDefault();
        next.focus();
    }
}

function focused(key: string): void {
    active.value = key;
}

function reveal(key: string): boolean {
    if (groups.value.missed.some((post) => post.key === key)) {
        showMissed.value = true;
        return true;
    }
    if (
        groups.value.later.some((week) =>
            week.entries.some((entry) => (entry.type === 'post' ? entry.post.key === key : entry.posts.some((post) => post.key === key))),
        )
    ) {
        showLater.value = true;
        return true;
    }
    return visible.value.some((post) => post.key === key);
}

defineExpose({ reveal });
</script>

<template>
    <div class="post-list" @keydown="moveFocus">
        <p v-if="empty" class="post-list__nothing">{{ nothingBefore ?? t('publishing.nothingPlanned') }}</p>
        <template v-else>
            <div v-if="missedCount > 0" class="post-list__missed">
                <p class="post-list__missed-line">{{ t('publishing.missed', { n: missedCount }, missedCount) }}</p>
                <BaseButton size="compact" variant="ghost" :aria-expanded="showMissed" @click="showMissed = !showMissed">{{
                    showMissed ? t('common.hide') : t('common.show')
                }}</BaseButton>
            </div>
            <ul v-if="showMissed && missedCount > 0" class="post-list__rows" role="list">
                <PostRow
                    v-for="post in groups.missed"
                    :key="post.key"
                    :post="post"
                    :today="today"
                    :inks="inks"
                    :covers="covers"
                    :phase="phaseOf(post)"
                    :focusable="focusKey === post.key"
                    @focused="focused"
                />
            </ul>
            <ul v-if="groups.late.length > 0" class="post-list__rows" role="list" data-late-posts>
                <PostRow
                    v-for="post in groups.late"
                    :key="post.key"
                    :post="post"
                    :today="today"
                    :inks="inks"
                    :covers="covers"
                    :phase="phaseOf(post)"
                    :focusable="focusKey === post.key"
                    @focused="focused"
                />
            </ul>
            <p class="post-list__today" role="separator" :aria-label="t('next.today', { day: format.day(today, today) })">
                {{ t('next.today', { day: format.day(today, today) }) }}
            </p>
            <template v-for="{ week, which } in nearWeeks" :key="which">
                <section class="post-list__week" :aria-label="weekTitle(week, which)">
                    <h3 class="post-list__group">{{ weekTitle(week, which) }}</h3>
                    <ul v-if="week.entries.length > 0" class="post-list__rows" role="list">
                        <template v-for="entry in week.entries" :key="entryKey(entry)">
                            <PostRow
                                v-if="entry.type === 'post'"
                                :post="entry.post"
                                :today="today"
                                :inks="inks"
                                :covers="covers"
                                :phase="phaseOf(entry.post)"
                                :focusable="focusKey === entry.post.key"
                                @focused="focused"
                            />
                            <li v-else class="post-list__day surface-inverse" data-release-day>
                                <p class="post-list__day-header">{{ releaseHeader(entry.day, entry.releases) }}</p>
                                <ul v-if="entry.posts.length > 0" class="post-list__rows" role="list">
                                    <PostRow
                                        v-for="post in entry.posts"
                                        :key="post.key"
                                        :post="post"
                                        :today="today"
                                        :inks="inks"
                                        :covers="covers"
                                        :phase="phaseOf(post)"
                                        :focusable="focusKey === post.key"
                                        on-release-day
                                        @focused="focused"
                                    />
                                </ul>
                            </li>
                        </template>
                    </ul>
                    <p v-else class="post-list__nothing">{{ t('publishing.nothingPlanned') }}</p>
                </section>
            </template>
            <template v-if="groups.later.length > 0">
                <template v-if="showLater">
                    <section
                        v-for="week in groups.later"
                        :key="week.weekEnd"
                        class="post-list__week"
                        :aria-label="weekTitle(week, 'later')"
                    >
                        <h3 class="post-list__group">{{ weekTitle(week, 'later') }}</h3>
                        <ul class="post-list__rows" role="list">
                            <template v-for="entry in week.entries" :key="entryKey(entry)">
                                <PostRow
                                    v-if="entry.type === 'post'"
                                    :post="entry.post"
                                    :today="today"
                                    :inks="inks"
                                    :covers="covers"
                                    :phase="phaseOf(entry.post)"
                                    :focusable="focusKey === entry.post.key"
                                    @focused="focused"
                                />
                                <li v-else class="post-list__day surface-inverse" data-release-day>
                                    <p class="post-list__day-header">{{ releaseHeader(entry.day, entry.releases) }}</p>
                                    <ul v-if="entry.posts.length > 0" class="post-list__rows" role="list">
                                        <PostRow
                                            v-for="post in entry.posts"
                                            :key="post.key"
                                            :post="post"
                                            :today="today"
                                            :inks="inks"
                                            :covers="covers"
                                            :phase="phaseOf(post)"
                                            :focusable="focusKey === post.key"
                                            on-release-day
                                            @focused="focused"
                                        />
                                    </ul>
                                </li>
                            </template>
                        </ul>
                    </section>
                </template>
                <BaseButton v-else class="post-list__more" @click="showLater = true">
                    {{ t('publishing.showMore', { n: groups.laterCount, day: format.day(view.horizon, today) }) }}
                </BaseButton>
            </template>
        </template>
    </div>
</template>

<style scoped>
.post-list {
    display: flex;
    flex-direction: column;
}

.post-list__rows {
    display: flex;
    flex-direction: column;
}

.post-list__missed {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-3);
    padding-bottom: var(--space-2);
}

.post-list__missed-line {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.post-list__today {
    margin-top: var(--space-2);
    padding: 0.375rem 0;
    border-top: var(--rule-today) solid var(--color-ink);
    font: 600 var(--text-meta) / 1.35 var(--font-sleeve);
}

.post-list__week {
    padding-bottom: var(--space-2);
    border-bottom: var(--rule-friday) solid var(--color-ink);
}

.post-list__week + .post-list__week {
    margin-top: var(--space-3);
}

.post-list__group {
    padding: var(--space-2) 0 var(--space-1);
    font: 600 var(--text-lead) / 1.3 var(--font-sleeve);
}

.post-list__nothing {
    padding: var(--space-2) 0;
    color: var(--color-muted);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.post-list__day {
    margin: var(--space-1) 0;
    padding: var(--space-3);
    border-radius: var(--radius-print);
}

.post-list__day-header {
    font: 600 var(--text-lead) / 1.25 var(--font-sleeve);
}

.post-list__more {
    align-self: flex-start;
    margin-top: var(--space-4);
}
</style>
