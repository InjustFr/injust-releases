<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { VueDraggable } from 'vue-draggable-plus';
import type { ReleaseDetailView, SongSummaryView, TrackView } from '../../../../../contract/views';
import AddSongsCombobox from './AddSongsCombobox.vue';
import PhonogramMark from './PhonogramMark.vue';
import TrackRow from './TrackRow.vue';
import UpcBox from './UpcBox.vue';
import { formatDuration } from '../../../domain/releases/durations';
import { trackLine } from '../../../domain/releases/trackLine';
import { inkOf } from '../../../domain/songs/ink';
import { yearOf } from '../../../domain/dates/days';
import { SEPARATOR, type MenuEntry } from '../../../domain/ui/menu';
import { moved } from '../../../domain/ui/reorder';
import { useReleaseActions } from '../../../application/useReleaseActions';
import { useContextMenu } from '../../../application/useContextMenu';
import { useInkIn } from '../../composables/useInkIn';
import { useLocate } from '../../../application/useLocate';
import { usePlayer } from '../../../application/usePlayer';
import { useReleaseDialogs } from '../../../application/useReleaseDialogs';
import { useOptionalReleasePage } from '../../../application/useReleasePage';
import { useToast } from '../../../application/useToast';

const props = withDefaults(
    defineProps<{ release: ReleaseDetailView; songs?: readonly SongSummaryView[]; editable?: boolean; pressed?: boolean }>(),
    {
        songs: () => [],
        editable: false,
        pressed: false,
    },
);

const { t } = useI18n();
const actions = useReleaseActions();
const router = useRouter();
const toast = useToast();
const player = usePlayer();
const locate = useLocate();
const contextMenu = useContextMenu();
const releaseDialogs = useReleaseDialogs();
const page = useOptionalReleasePage();

const order = ref<TrackView[]>([...props.release.tracks]);
const active = ref(0);
const list = ref<HTMLElement | null>(null);

watch(
    () => props.release.tracks,
    (tracks) => {
        order.value = [...tracks];
        active.value = Math.min(active.value, Math.max(0, tracks.length - 1));
    },
);

const inkTracks = computed(() => props.release.tracks.map((track) => ({ id: track.song.id, ink: inkOf(track.song) })));
const rowOf = (id: string): HTMLElement | null => list.value?.querySelector<HTMLElement>(`[data-song="${CSS.escape(id)}"]`) ?? null;
const inkIn = useInkIn(inkTracks, rowOf);

const onRelease = computed(() => new Set(props.release.tracks.map((track) => track.song.id)));
const totalTime = computed(() =>
    props.release.durationsKnown && props.release.durationSeconds !== null ? formatDuration(props.release.durationSeconds) : null,
);
const year = computed(() => (props.release.releaseOn === null ? null : yearOf(props.release.releaseOn)));

const openSong = (track: TrackView): void => {
    void router.push(`/songs/${track.song.id}`);
};

async function play(track: TrackView): Promise<void> {
    const link = track.finalMaster;
    if (link === null) {
        return;
    }
    if (link.missing) {
        locate.open(
            link,
            props.release.tracks.flatMap((entry) => (entry.finalMaster === null ? [] : [entry.finalMaster])),
        );
        return;
    }
    try {
        if (!link.playable) {
            if (await actions.openFile(link.id)) {
                toast.info(t('release.track.aiffOpened', { song: track.song.title }));
            }
            return;
        }
        const started = await player.toggle({ link, title: track.song.title, songId: track.song.id });
        if (!started) {
            toast.error(t('errors.file.not_playable', { name: link.name }));
        }
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    }
}

function menu(track: TrackView): MenuEntry[] {
    const entries: MenuEntry[] = [
        {
            id: 'open-song',
            label: t('release.track.open'),
            keys: '↩',
            run: () => {
                openSong(track);
            },
        },
    ];
    if (page !== null && props.release.type !== 'single' && track.single === null) {
        entries.push({
            id: 'mark-single',
            label: t('release.track.markSingle'),
            run: () => {
                page.dialogs.promoting = track;
            },
        });
    }
    if (track.single !== null) {
        entries.push({ id: 'open-single', label: t('release.track.openSingle'), run: () => page?.openSingle(track) });
    }
    if (page !== null) {
        entries.push(SEPARATOR, {
            id: 'remove-track',
            label: t('release.track.remove', { release: props.release.title }),
            keys: '⌫',
            danger: true,
            run: () => void page.removeTrack(track),
        });
    }
    return entries;
}

async function reorder(next: readonly TrackView[]): Promise<boolean> {
    if (page === null) {
        return false;
    }
    const saved = await page.reorderTracks(next.map((track) => track.song.id));
    if (!saved) {
        order.value = [...props.release.tracks];
    }
    return saved;
}

function dropped(): void {
    void reorder(order.value);
}

function move(index: number, delta: -1 | 1): void {
    const next = moved(order.value, index, delta);
    if (next === null || page === null) {
        return;
    }
    inkIn.interrupt();
    order.value = next;
    active.value = index + delta;
    void reorder(next).then(() => rowOf(next[index + delta]?.song.id ?? '')?.focus());
}

function onListKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.metaKey || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) {
        return;
    }
    const rows = [...(list.value?.querySelectorAll<HTMLElement>('.track-row') ?? [])];
    const index = rows.indexOf(event.target as HTMLElement);
    const next = rows[index + (event.key === 'ArrowDown' ? 1 : -1)];
    if (index !== -1 && next !== undefined) {
        event.preventDefault();
        next.focus();
    }
}
</script>

<template>
    <div :class="['sleeve-back', `sleeve-back--${inkIn.phase.value}`]" :style="{ '--stagger': `${String(inkIn.stagger.value)}ms` }">
        <div ref="list" class="sleeve-back__list" @keydown="onListKeydown">
            <VueDraggable
                v-model="order"
                tag="ol"
                class="sleeve-back__tracks"
                :aria-label="t('release.flat.tracklist')"
                :disabled="!editable"
                :animation="160"
                ghost-class="sleeve-back__ghost"
                :delay="80"
                @start="inkIn.interrupt()"
                @update="dropped"
            >
                <TrackRow
                    v-for="(track, index) in order"
                    :key="track.song.id"
                    :track="track"
                    :line="trackLine(track, release.warnings, release.today)"
                    :ink="inkIn.state(track.song.id, inkOf(track.song))"
                    :today="release.today"
                    :focusable="index === active"
                    :pressed="pressed"
                    :playing="track.finalMaster !== null && player.playing(track.finalMaster.id)"
                    :loading="track.finalMaster !== null && player.loading(track.finalMaster.id)"
                    @play="play(track)"
                    @open="openSong(track)"
                    @move="move(index, $event)"
                    @remove="page?.removeTrack(track)"
                    @menu="contextMenu.open($event, menu(track))"
                    @focused="active = index"
                />
            </VueDraggable>
        </div>
        <AddSongsCombobox
            v-if="editable && page !== null"
            :songs="songs"
            :on-release="onRelease"
            :release="release.title"
            @add="page.addTrack($event.id, $event.title)"
            @create="page.addNewSong($event)"
        />
        <div class="sleeve-back__print">
            <div class="sleeve-back__small">
                <p>{{ t('release.flat.legend') }}</p>
                <p v-if="totalTime !== null" class="tnum">{{ t('release.flat.totalTime', { duration: totalTime }) }}</p>
                <p v-if="year !== null" class="tnum">
                    <PhonogramMark />{{
                        release.artistName === null
                            ? t('release.flat.phonogram', { year })
                            : t('release.flat.phonogramArtist', { year, artist: release.artistName })
                    }}
                </p>
            </div>
            <UpcBox v-if="!pressed || release.upc !== null" :upc="release.upc" @edit="releaseDialogs.edit(release, 'upc')" />
        </div>
    </div>
</template>

<style scoped>
.sleeve-back {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
    padding: 1rem 1.125rem 0.875rem;
    background: var(--color-surface);
    color: var(--color-ink);
}

.sleeve-back__tracks {
    display: flex;
    flex-direction: column;
}

.sleeve-back__tracks :deep(.sleeve-back__ghost) {
    opacity: 0.45;
    box-shadow: inset 0 var(--rule-friday) 0 var(--color-ink);
}

.sleeve-back__print {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-3);
    margin-top: auto;
    padding-top: var(--space-3);
}

.sleeve-back__small {
    display: flex;
    flex-direction: column;
    gap: 0.0625rem;
    min-width: 0;
    color: var(--color-muted);
    font: 400 var(--text-small) / 1.45 var(--font-sleeve);
}
</style>
