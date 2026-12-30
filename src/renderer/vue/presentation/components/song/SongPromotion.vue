<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { SongDetailView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import RowMenu from '../ui/RowMenu.vue';
import PostRow from '../publishing/PostRow.vue';
import { relativeDay } from '../../../domain/dates/days';
import { inkOf, type Ink } from '../../../domain/songs/ink';
import { promotionFact, type PromotionLine } from '../../../domain/songs/promotionFact';
import type { MenuEntry } from '../../../domain/ui/menu';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePostActions } from '../../../application/usePostActions';
import { usePublishingDialogs } from '../../../application/usePublishingDialogs';
import { kindNameKey } from '../../../domain/publishing/kinds';

const props = defineProps<{ song: SongDetailView }>();

const { t } = useI18n();
const router = useRouter();
const format = useDayFormat();
const actions = usePostActions();
const dialogs = usePublishingDialogs();

const today = computed(() => props.song.today);
const fact = computed(() => promotionFact(props.song.promotion, props.song.state === 'shelved'));
const inks = computed<ReadonlyMap<string, Ink>>(() => new Map([[props.song.id, inkOf(props.song)]]));
const covers = new Map<string, string | null>();
const day = (value: string): string => format.value.day(value, today.value);

function when(value: string): string {
    const relative = relativeDay(value, today.value, false);
    return relative.kind === 'today' ? t('common.today') : relative.kind === 'tomorrow' ? t('common.tomorrow') : day(value);
}

function lineText(line: PromotionLine): string {
    switch (line.key) {
        case 'song.promotion.nextPost':
            return t(line.key, { when: when(line.day), kind: line.title ?? t(kindNameKey(line.kind)) });
        case 'song.promotion.waitingCampaign':
        case 'song.promotion.backOn':
            return t(line.key, { day: day(line.day), release: line.release });
        case 'song.promotion.none':
            return t(line.key);
        default:
            return t(line.key, { day: day(line.day) });
    }
}

const text = computed(() => fact.value.lines.map(lineText).join(' '));

async function promoteNow(): Promise<void> {
    try {
        await actions.promote(props.song.id, props.song.title, today.value);
    } catch (error) {
        actions.fail(error);
    }
}

async function stopToday(): Promise<void> {
    try {
        await actions.stop(props.song.promotion, today.value, today.value);
    } catch (error) {
        actions.fail(error);
    }
}

const menu = computed<MenuEntry[]>(() => {
    const promotion = props.song.promotion;
    const entries: MenuEntry[] = [
        { id: 'stop-promoting', label: t('publishing.stop'), run: () => void stopToday() },
        {
            id: 'stop-promoting-on',
            label: t('publishing.stopOn'),
            run: () => {
                dialogs.stopOn(promotion);
            },
        },
    ];
    if (promotion.stopsOn !== null) {
        entries.push({ id: 'keep-promoting', label: t('publishing.keep'), run: () => void actions.keep(promotion) });
    }
    entries.push({ id: 'open-in-publishing', label: t('next.openInPublishing'), run: () => void router.push('/publishing') });
    return entries;
});

function act(): void {
    if (fact.value.action === 'promote') {
        dialogs.promote(props.song.id);
    } else {
        void promoteNow();
    }
}

const buttonLabel = computed(() => {
    switch (fact.value.action) {
        case 'promote-again':
            return t('publishing.promoteAgain');
        case 'promote-now':
            return t('publishing.promoteNow');
        default:
            return t('song.promotion.promote');
    }
});
</script>

<template>
    <div class="song-promotion">
        <p class="song-promotion__fact">
            <span class="song-promotion__label">{{ t('song.fact.promotion') }}</span>
            <span class="song-promotion__text">{{ text }}</span>
            <RowMenu v-if="fact.action === 'menu'" :items="menu" />
            <BaseButton v-else size="compact" variant="ghost" :disabled="fact.disabled" @click="act">{{ buttonLabel }}</BaseButton>
        </p>
        <p v-if="fact.disabled" class="song-promotion__reason">{{ t('song.promotion.shelvedReason') }}</p>
        <ul v-if="song.posts.length > 0" class="song-promotion__posts" role="list" :aria-label="t('song.promotion.posts')">
            <PostRow
                v-for="post in song.posts"
                :key="post.key"
                :post="post"
                :today="today"
                :inks="inks"
                :covers="covers"
                :phase="song.promotion.phase"
                hide-song
            />
        </ul>
    </div>
</template>

<style scoped>
.song-promotion {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: 48rem;
}

.song-promotion__fact {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    font: 400 var(--text-ui) / 1.5 var(--font-sleeve);
}

.song-promotion__label {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.song-promotion__reason {
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.song-promotion__posts {
    display: flex;
    flex-direction: column;
}
</style>
