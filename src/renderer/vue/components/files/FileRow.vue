<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { FileLinkView } from '../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import KeeperEllipse from '../ui/KeeperEllipse.vue';
import RowMenu from '../ui/RowMenu.vue';
import FileTypeTile from './FileTypeTile.vue';
import PlayDisc, { type DiscState } from './PlayDisc.vue';
import { crumbs, fileNote, fileStateOf, middleTruncate } from '../../files/fileActions';
import { linkUrl } from '../../files/mediaUrl';
import type { MenuEntry } from '../../ui/menu';
import { useContextMenu } from '../../composables/useContextMenu';
import { useDayFormat } from '../../composables/useDayFormat';
import { useToday } from '../../composables/useToday';

const props = withDefaults(
    defineProps<{
        file: FileLinkView;
        playing?: boolean;
        loading?: boolean;
        isNew?: boolean;
        cover?: boolean;
        stage?: string | null;
        deck?: 'A' | 'B' | null;
        rootMissing?: { name: string; path: string } | null;
        primary?: { label: string; run: () => void } | null;
        menu?: readonly MenuEntry[];
        detail?: { text: string; warn: boolean } | null;
    }>(),
    {
        playing: false,
        loading: false,
        isNew: false,
        cover: false,
        stage: null,
        deck: null,
        rootMissing: null,
        primary: null,
        menu: () => [],
        detail: null,
    },
);

const emit = defineEmits<{ play: [] }>();

const PATH_MAX = 64;

const { t } = useI18n();
const format = useDayFormat();
const today = useToday();
const contextMenu = useContextMenu();

const versioned = computed(() => props.file.version !== null && ['master', 'mix', 'demo'].includes(props.file.kind));
const title = computed(() => {
    if (props.file.label !== null) {
        return props.file.label;
    }
    return versioned.value ? t(`files.label.${props.file.kind}`, { n: props.file.version ?? 0 }) : props.file.name;
});
const path = computed(() => middleTruncate(crumbs(props.file).join(' › '), PATH_MAX));
const note = computed(() => fileNote(props.file));
const edited = computed(() =>
    props.file.modifiedAt !== null && ['audio', 'logic_project'].includes(props.file.fileType)
        ? t('files.edited', { day: format.value.day(props.file.modifiedAt.slice(0, 10), today.value) })
        : null,
);
const lead = computed<'disc' | 'thumb' | 'tile'>(() => {
    if (props.file.missing) {
        return props.file.playable ? 'disc' : 'tile';
    }
    if (props.file.playable) {
        return 'disc';
    }
    return props.file.previewable ? 'thumb' : 'tile';
});
const disc = computed<DiscState>(() => {
    const state = fileStateOf(props.file, props.playing, props.loading);
    return state === 'ok' ? 'idle' : state;
});
const discLabel = computed(() => (props.playing ? t('files.pause') : t('files.playNamed', { name: title.value })));
</script>

<template>
    <div
        :class="['file-row', { 'file-row--missing': file.missing, 'file-row--playing': playing }]"
        @contextmenu="menu.length > 0 && contextMenu.open($event, menu)"
    >
        <span class="file-row__lead">
            <PlayDisc v-if="lead === 'disc'" :state="disc" :label="discLabel" @press="emit('play')" />
            <img v-else-if="lead === 'thumb'" class="file-row__thumb" :src="linkUrl(file.id)" alt="" />
            <FileTypeTile v-else :file="file" />
        </span>
        <span class="file-row__body">
            <span class="file-row__title">
                <span class="file-row__name">
                    <template v-if="versioned && file.final && file.label === null">
                        {{ t(`files.kind.${file.kind}`) }}
                        <span class="file-row__version tnum">{{ file.version }}<KeeperEllipse /></span>
                    </template>
                    <template v-else>{{ title }}</template>
                </span>
                <span v-if="file.final" class="file-row__tag file-row__tag--ink">{{ t('files.tag.final') }}</span>
                <span v-if="cover" class="file-row__tag">{{ t('files.tag.cover') }}</span>
                <span v-if="stage !== null" class="file-row__tag">{{ stage }}</span>
                <span v-if="isNew" class="file-row__tag">{{ t('files.tag.new') }}</span>
                <span v-if="deck !== null" class="file-row__tag file-row__tag--ink">{{ deck }}</span>
            </span>
            <span v-if="rootMissing !== null" class="file-row__note file-row__note--missing">
                {{ t('files.rootMissing', { root: rootMissing.name, path: rootMissing.path }) }}
            </span>
            <span v-else-if="file.missing" class="file-row__note file-row__note--missing">{{
                t('files.missing', { path: file.displayPath })
            }}</span>
            <span v-else class="file-row__meta" :title="file.displayPath">
                <span v-if="detail !== null" :class="['file-row__detail', { 'file-row__detail--warn': detail.warn }]">{{
                    detail.text
                }}</span>
                <span class="file-row__path">{{ versioned && file.label === null ? file.name : path }}</span>
                <span v-if="note !== null" class="file-row__aside">
                    {{ note.key === 'files.noPreview' ? t(note.key, { type: t(`files.type.${note.type}`) }) : t(note.key) }}
                </span>
                <span v-else-if="edited !== null" class="file-row__aside">{{ edited }}</span>
                <span v-if="file.root === null" class="file-row__aside">{{ t('files.outside') }}</span>
            </span>
        </span>
        <span class="file-row__actions">
            <BaseButton v-if="primary !== null" size="compact" @click="primary.run()">{{ primary.label }}</BaseButton>
        </span>
        <RowMenu v-if="menu.length > 0" :items="menu" />
    </div>
</template>

<style scoped>
.file-row {
    display: grid;
    grid-template-columns: 2rem minmax(0, 1fr) auto 2rem;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--row-min);
    padding: var(--space-2) 0;
}

.file-row + .file-row {
    border-top: var(--rule) solid var(--color-rule);
}

.file-row__lead {
    display: inline-flex;
    align-items: center;
    justify-content: center;
}

.file-row__thumb {
    width: 2rem;
    height: 2rem;
    object-fit: cover;
    outline: var(--rule) solid var(--color-art-edge);
}

.file-row__body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.file-row__title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
}

.file-row__name {
    overflow-wrap: anywhere;
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.file-row__version {
    position: relative;
    display: inline-block;
    margin: 0 0.25rem 0 0.375rem;
    padding: 0 0.125rem;
}

.file-row__tag {
    display: inline-flex;
    align-items: center;
    height: 1.25rem;
    padding: 0 0.375rem;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-tag);
    font: 500 var(--text-small) / 1 var(--font-sleeve);
}

.file-row__tag--ink {
    border-color: var(--color-ink);
    background: var(--color-ink);
    color: var(--color-on-ink);
}

.file-row__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    min-width: 0;
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.file-row__path {
    min-width: 0;
    overflow-wrap: anywhere;
}

.file-row__detail {
    color: var(--color-ink);
}

.file-row__detail--warn {
    color: var(--color-missing);
}

.file-row__note {
    max-width: var(--measure);
    font: 400 var(--notes-small) / 1.55 var(--font-notes);
}

.file-row__note--missing {
    color: var(--color-missing);
}

.file-row__actions {
    display: inline-flex;
    gap: var(--space-2);
}
</style>
