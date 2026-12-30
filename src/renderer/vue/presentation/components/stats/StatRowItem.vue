<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayString, StatRowView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import RowMenu from '../ui/RowMenu.vue';
import { isSocial } from '../../../domain/stats/figures';
import type { MenuEntry } from '../../../domain/ui/menu';
import { useContextMenu } from '../../../application/useContextMenu';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatText } from '../../../application/useStatText';

const props = withDefaults(defineProps<{ row: StatRowView; today: DayString; focusable?: boolean }>(), { focusable: false });

const emit = defineEmits<{ song: []; post: []; ignore: []; focused: [] }>();

const { t } = useI18n();
const format = useDayFormat();
const text = useStatText();
const contextMenu = useContextMenu();

const social = computed(() => isSocial(props.row.source));
const canPost = computed(() => social.value && props.row.isVideo);
const label = computed(() => props.row.label ?? t('stats.noLabel'));
const day = computed(() => (props.row.day === null ? null : format.value.day(props.row.day, props.today)));
const figure = computed(() => text.figures(props.row.metrics, [social.value ? 'views' : 'streams']));
const suggestion = computed(() => {
    const post = props.row.suggestions.posts[0];
    if (post !== undefined) {
        return text.postText(post, props.today);
    }
    return props.row.suggestions.songs.map((song) => song.title)[0] ?? null;
});
const name = computed(() =>
    t('stats.toMatch.row', { source: text.sourceName(props.row.source), day: day.value ?? '', label: label.value }),
);

const menu = computed<MenuEntry[]>(() => {
    const entries: MenuEntry[] = [
        {
            id: 'match-row-song',
            label: t('stats.songButton'),
            keys: 'S',
            run: () => {
                emit('song');
            },
        },
    ];
    if (canPost.value) {
        entries.push({
            id: 'match-row-post',
            label: t('stats.postButton'),
            keys: 'O',
            run: () => {
                emit('post');
            },
        });
    }
    entries.push({
        id: 'ignore-row',
        label: t('stats.ignore'),
        keys: 'I',
        run: () => {
            emit('ignore');
        },
    });
    return entries;
});

function onKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey || event.altKey) {
        return;
    }
    const key = event.key.toLowerCase();
    if (key === 's') {
        event.preventDefault();
        emit('song');
    } else if (key === 'o' && canPost.value) {
        event.preventDefault();
        emit('post');
    } else if (key === 'i') {
        event.preventDefault();
        emit('ignore');
    }
}
</script>

<template>
    <li
        :id="`row-${row.id}`"
        class="stat-row"
        data-stat-row
        :aria-label="name"
        :tabindex="focusable ? 0 : -1"
        @keydown="onKeydown"
        @focus="emit('focused')"
        @contextmenu="contextMenu.open($event, menu)"
    >
        <span class="stat-row__source">{{ text.sourceName(row.source) }}</span>
        <span class="stat-row__day tnum">{{ day ?? '' }}</span>
        <span :class="['stat-row__label', { 'stat-row__label--caption': social }]">{{ label }}</span>
        <span class="stat-row__figure tnum">{{ figure }}</span>
        <div class="stat-row__more">
            <p v-if="suggestion !== null" class="stat-row__suggestion">{{ t('stats.suggested', { post: suggestion }) }}</p>
            <div class="stat-row__actions">
                <BaseButton size="compact" @click="emit('song')">{{ t('stats.songButton') }}</BaseButton>
                <BaseButton v-if="canPost" size="compact" @click="emit('post')">{{ t('stats.postButton') }}</BaseButton>
                <BaseButton size="compact" variant="ghost" @click="emit('ignore')">{{ t('stats.ignore') }}</BaseButton>
            </div>
        </div>
        <div class="stat-row__menu"><RowMenu :items="menu" /></div>
    </li>
</template>

<style scoped>
.stat-row {
    display: grid;
    grid-template-columns: 7.5rem 6rem minmax(0, 1fr) auto 2rem;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-3) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.stat-row:focus-visible {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: calc(-1 * var(--focus-width));
}

.stat-row__source {
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.stat-row__day,
.stat-row__figure {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.4 var(--font-sleeve);
    white-space: nowrap;
}

.stat-row__label {
    display: -webkit-box;
    overflow: hidden;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.stat-row__label--caption {
    font: 400 var(--notes-small) / 1.5 var(--font-notes);
}

.stat-row__more {
    display: flex;
    flex-direction: column;
    grid-column: 3 / 5;
    gap: var(--space-2);
}

.stat-row__suggestion {
    font: 400 var(--notes-small) / 1.5 var(--font-notes);
}

.stat-row__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}

.stat-row__menu {
    grid-row: 1;
    grid-column: 5;
    align-self: start;
}

@container main (max-width: 52rem) {
    .stat-row {
        grid-template-columns: minmax(0, auto) minmax(0, 1fr) auto 2rem;
    }

    .stat-row__label {
        grid-row: 2;
        grid-column: 1 / 4;
    }

    .stat-row__figure {
        grid-column: 3;
    }

    .stat-row__menu {
        grid-column: 4;
    }

    .stat-row__more {
        grid-column: 1 / 4;
    }
}
</style>
