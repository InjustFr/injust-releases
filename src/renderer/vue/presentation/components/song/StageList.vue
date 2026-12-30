<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { Plus } from '@lucide/vue';
import { useI18n } from 'vue-i18n';
import { VueDraggable } from 'vue-draggable-plus';
import type { SongDetailView, StageView } from '../../../../../contract/views';
import BaseButton from '../ui/BaseButton.vue';
import StageRow from './StageRow.vue';
import { rovingTarget } from '../../ui/roving';
import { useSongPage } from '../../../application/useSongPage';
import { STAGE_TITLE_MAX } from '../../../domain/forms/limits';

const props = defineProps<{ song: SongDetailView }>();

const { t } = useI18n();
const page = useSongPage();

const order = ref<StageView[]>([...props.song.stages]);
const active = ref(0);
const list = ref<HTMLElement | null>(null);
const adding = ref('');
const addInput = ref<HTMLInputElement | null>(null);

watch(
    () => props.song.stages,
    (stages) => {
        order.value = [...stages];
        active.value = Math.min(active.value, Math.max(0, stages.length - 1));
    },
);

const currentId = computed(() => props.song.currentStage?.id ?? null);

const rowOf = (id: string): HTMLElement | null => list.value?.querySelector<HTMLElement>(`[data-stage="${CSS.escape(id)}"]`) ?? null;

async function dropped(): Promise<void> {
    const saved = await page.reorderStages(order.value.map((stage) => stage.id));
    if (!saved) {
        order.value = [...props.song.stages];
    }
}

async function move(index: number, delta: -1 | 1): Promise<void> {
    const id = order.value[index]?.id;
    const saved = await page.moveStage(index, delta);
    if (saved && id !== undefined) {
        active.value = index + delta;
        await nextTick();
        rowOf(id)?.focus();
    }
}

function onListKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.metaKey || event.ctrlKey) {
        return;
    }
    const rows = [...(list.value?.querySelectorAll<HTMLElement>('[data-stage-row]') ?? [])];
    const index = rows.indexOf(event.target as HTMLElement);
    if (index === -1) {
        return;
    }
    const next = rovingTarget(event.key, index, rows.length, 'vertical');
    if (next !== null && next !== index) {
        event.preventDefault();
        active.value = next;
        rows[next]?.focus();
    }
}

async function toggleEditing(): Promise<void> {
    page.editing.value = !page.editing.value;
    page.renaming.value = null;
    if (page.editing.value) {
        await nextTick();
        addInput.value?.focus();
    }
}

async function add(): Promise<void> {
    if (await page.addStage(adding.value)) {
        adding.value = '';
        await nextTick();
        addInput.value?.focus();
    }
}
</script>

<template>
    <section class="stage-list" aria-labelledby="song-stages">
        <header class="stage-list__header">
            <h2 id="song-stages" class="stage-list__title">{{ t('song.stagesHeading') }}</h2>
            <BaseButton size="compact" :variant="page.editing.value ? 'primary' : 'secondary'" @click="toggleEditing">{{
                page.editing.value ? t('song.doneEditing') : t('song.editStages')
            }}</BaseButton>
        </header>
        <div ref="list" @keydown="onListKeydown">
            <VueDraggable
                v-model="order"
                tag="ol"
                class="stage-list__rows"
                :aria-label="t('song.stagesHeading')"
                :disabled="!page.editing.value"
                handle=".stage-row__grip"
                :animation="160"
                ghost-class="stage-list__ghost"
                @update="dropped"
            >
                <StageRow
                    v-for="(stage, index) in order"
                    :key="stage.id"
                    :stage="stage"
                    :index="index"
                    :current="stage.id === currentId"
                    :focusable="index === active"
                    @focused="active = index"
                    @move="move(index, $event)"
                />
            </VueDraggable>
        </div>
        <form v-if="page.editing.value" class="stage-list__add" @submit.prevent="add">
            <Plus class="stage-list__plus" aria-hidden="true" />
            <input
                ref="addInput"
                v-model="adding"
                type="text"
                class="stage-list__input"
                :placeholder="t('song.addStagePlaceholder')"
                :aria-label="t('song.addStageAria')"
                :maxlength="STAGE_TITLE_MAX"
                autocomplete="off"
                spellcheck="false"
            />
        </form>
    </section>
</template>

<style scoped>
.stage-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
}

.stage-list__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
}

.stage-list__title {
    font: 600 var(--text-section) / 1.3 var(--font-sleeve);
}

.stage-list__rows {
    display: flex;
    flex-direction: column;
    border-bottom: var(--rule) solid var(--color-rule);
}

.stage-list__rows :deep(.stage-list__ghost) {
    opacity: 0.45;
    box-shadow: inset 0 var(--rule-friday) 0 var(--color-ink);
}

.stage-list__add {
    display: flex;
    align-items: center;
    gap: var(--space-2);
}

.stage-list__plus {
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
    color: var(--color-muted);
}

.stage-list__input {
    flex: 1;
    min-width: 0;
    height: var(--control-height);
    padding: 0 var(--space-3);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    color: var(--color-ink);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
}

.stage-list__input::placeholder {
    color: var(--color-muted);
}
</style>
