<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { PromotedSongView, PublishingView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import InkedTitle from '../ui/InkedTitle.vue';
import RowMenu from '../ui/RowMenu.vue';
import { relativeDay } from '../../../domain/dates/days';
import { rotationGroupKey, rotationLines, rotationRows, type RotationLine } from '../../../domain/publishing/rotation';
import type { Ink } from '../../../domain/songs/ink';
import type { MenuEntry } from '../../../domain/ui/menu';
import { useContextMenu } from '../../../application/useContextMenu';
import { useDayFormat } from '../../../application/useDayFormat';
import { usePostActions } from '../../../application/usePostActions';
import { usePublishingDialogs } from '../../../application/usePublishingDialogs';
import { kindNameKey } from '../../../domain/publishing/kinds';

const props = defineProps<{ view: PublishingView; inks: ReadonlyMap<string, Ink> }>();

const { t } = useI18n();
const router = useRouter();
const format = useDayFormat();
const contextMenu = useContextMenu();
const actions = usePostActions();
const dialogs = usePublishingDialogs();

const openGroups = reactive(new Set<string>());
const showStopped = ref(false);
const today = computed(() => props.view.today);
const rows = computed(() => rotationRows(props.view.songs, openGroups));

const inkOf = (song: PromotedSongView): Ink => props.inks.get(song.song.id) ?? { ink: 0, final: false };
const day = (value: string): string => format.value.day(value, today.value);

function whenText(value: string): string {
    const relative = relativeDay(value, today.value, false);
    switch (relative.kind) {
        case 'today':
            return t('common.today');
        case 'tomorrow':
            return t('common.tomorrow');
        default:
            return day(value);
    }
}

function lineText(line: RotationLine): string {
    switch (line.key) {
        case 'publishing.rotation.active':
            return t(line.key, { phase: t(`publishing.phase.${line.phase}`), day: day(line.day) });
        case 'publishing.rotation.next':
            return t(line.key, { when: whenText(line.day), kind: t(kindNameKey(line.kind)) });
        case 'publishing.rotation.waitingCampaign':
        case 'publishing.rotation.backOn':
            return t(line.key, { day: day(line.day), release: line.release });
        default:
            return t(line.key, { day: day(line.day) });
    }
}

function linesOf(song: PromotedSongView): string {
    const parts: string[] = [];
    for (const line of rotationLines(song)) {
        const previous = parts.at(-1);
        if (line.key === 'publishing.rotation.until' && previous !== undefined) {
            parts[parts.length - 1] = `${previous.replace(/\.$/u, '')}, ${lineText(line)}.`;
        } else {
            parts.push(lineText(line));
        }
    }
    return parts.join(' ');
}

async function promoteNow(song: PromotedSongView): Promise<void> {
    try {
        await actions.promote(song.song.id, song.song.title, today.value);
    } catch (error) {
        actions.fail(error);
    }
}

async function stopToday(song: PromotedSongView): Promise<void> {
    try {
        await actions.stop(song, today.value, today.value);
    } catch (error) {
        actions.fail(error);
    }
}

function menuOf(song: PromotedSongView): MenuEntry[] {
    const entries: MenuEntry[] = [];
    if (song.state === 'active') {
        entries.push(
            { id: 'stop-promoting', label: t('publishing.stop'), run: () => void stopToday(song) },
            {
                id: 'stop-promoting-on',
                label: t('publishing.stopOn'),
                run: () => {
                    dialogs.stopOn(song);
                },
            },
        );
        if (song.stopsOn !== null) {
            entries.push({ id: 'keep-promoting', label: t('publishing.keep'), run: () => void actions.keep(song) });
        }
    } else if (song.state === 'stopped' && song.backOn === null) {
        entries.push({ id: 'promote-again', label: t('publishing.promoteAgain'), run: () => void promoteNow(song) });
    } else {
        entries.push({ id: 'promote-now', label: t('publishing.promoteNow'), run: () => void promoteNow(song) });
    }
    entries.push({ id: 'open-song', label: t('next.openSong'), run: () => void router.push(`/songs/${song.song.id}`) });
    return entries;
}
</script>

<template>
    <div class="rotation">
        <ul class="rotation__rows" role="list">
            <template v-for="row in rows" :key="row.type === 'song' ? row.song.song.id : rotationGroupKey(row)">
                <li v-if="row.type === 'song'" class="rotation__row" @contextmenu="contextMenu.open($event, menuOf(row.song))">
                    <div class="rotation__body">
                        <RouterLink class="rotation__title" :to="`/songs/${row.song.song.id}`">
                            <InkedTitle :ink="inkOf(row.song).ink" :final="inkOf(row.song).final" size="title">{{
                                row.song.song.title
                            }}</InkedTitle>
                        </RouterLink>
                        <p v-if="row.lines.length > 0" class="rotation__meta">{{ linesOf(row.song) }}</p>
                        <BaseButton
                            v-if="row.song.state === 'none'"
                            class="rotation__action"
                            size="compact"
                            @click="promoteNow(row.song)"
                            >{{ t('publishing.promoteNow') }}</BaseButton
                        >
                    </div>
                    <RowMenu :items="menuOf(row.song)" />
                </li>
                <li v-else class="rotation__row rotation__row--group">
                    <p class="rotation__meta">
                        {{ t('publishing.rotation.group', { n: row.songs.length, release: row.release.title, day: day(row.day) }) }}
                    </p>
                    <BaseButton size="compact" variant="ghost" @click="openGroups.add(rotationGroupKey(row))">{{
                        t('common.show')
                    }}</BaseButton>
                </li>
            </template>
        </ul>
        <section v-if="view.stopped.length > 0" class="rotation__stopped">
            <div class="rotation__stopped-head">
                <h3 class="rotation__stopped-title">
                    {{ t('publishing.rotation.stoppedGroup', { n: view.stopped.length }, view.stopped.length) }}
                </h3>
                <BaseButton size="compact" variant="ghost" :aria-expanded="showStopped" @click="showStopped = !showStopped">{{
                    showStopped ? t('common.hide') : t('common.show')
                }}</BaseButton>
            </div>
            <ul v-if="showStopped" class="rotation__rows" role="list">
                <li
                    v-for="song in view.stopped"
                    :key="song.song.id"
                    class="rotation__row"
                    @contextmenu="contextMenu.open($event, menuOf(song))"
                >
                    <div class="rotation__body">
                        <RouterLink class="rotation__title" :to="`/songs/${song.song.id}`">
                            <InkedTitle :ink="inkOf(song).ink" :final="inkOf(song).final" size="title">{{ song.song.title }}</InkedTitle>
                        </RouterLink>
                        <p class="rotation__meta">{{ linesOf(song) }}</p>
                        <BaseButton class="rotation__action" size="compact" @click="promoteNow(song)">{{
                            t('publishing.promoteAgain')
                        }}</BaseButton>
                    </div>
                    <RowMenu :items="menuOf(song)" />
                </li>
            </ul>
        </section>
        <BaseButton class="rotation__promote" @click="dialogs.promote()">{{ t('publishing.promoteSong') }}</BaseButton>
    </div>
</template>

<style scoped>
.rotation {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.rotation__rows {
    display: flex;
    flex-direction: column;
}

.rotation__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 2rem;
    align-items: start;
    gap: var(--space-3);
    padding: var(--space-3) 0;
    border-top: var(--rule) solid var(--color-rule);
}

.rotation__row:first-child {
    border-top: none;
    padding-top: 0;
}

.rotation__row--group {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
}

.rotation__body {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-1);
    min-width: 0;
}

.rotation__title {
    overflow-wrap: anywhere;
    text-decoration: none;
}

.rotation__title:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

.rotation__meta {
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.45 var(--font-sleeve);
}

.rotation__action {
    margin-top: var(--space-1);
}

.rotation__stopped-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
}

.rotation__stopped-title {
    font: 600 var(--text-ui) / 1.35 var(--font-sleeve);
}

.rotation__promote {
    align-self: flex-start;
}
</style>
