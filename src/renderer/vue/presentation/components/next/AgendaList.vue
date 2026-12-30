<script setup lang="ts">
import type { AgendaItemView, DayString, WorkStatus } from '../../../../../contract/views';
import AgendaRow from './AgendaRow.vue';
import { itemKey, type AgendaRowModel, type StepItem } from '../../../domain/agenda/rows';
import type { Ink } from '../../../domain/songs/ink';

export interface AgendaContext {
    today: DayString;
    ticked: ReadonlySet<string>;
    inks: ReadonlyMap<string, Ink>;
    covers: ReadonlyMap<string, string | null>;
    focusKey: string | null;
}

defineProps<{ rows: readonly AgendaRowModel[]; context: AgendaContext }>();

const emit = defineEmits<{
    tick: [item: AgendaItemView];
    untick: [item: AgendaItemView];
    status: [item: AgendaItemView, status: WorkStatus];
    link: [item: StepItem];
    focused: [key: string];
}>();
</script>

<template>
    <ul class="agenda-list" role="list">
        <AgendaRow
            v-for="row in rows"
            :key="itemKey(row.item)"
            :row="row"
            :today="context.today"
            :ticked="context.ticked"
            :inks="context.inks"
            :covers="context.covers"
            :focusable="context.focusKey === itemKey(row.item)"
            @tick="emit('tick', $event)"
            @untick="emit('untick', $event)"
            @status="(item, status) => emit('status', item, status)"
            @link="emit('link', $event)"
            @focused="emit('focused', $event)"
        />
    </ul>
</template>

<style scoped>
.agenda-list {
    display: flex;
    flex-direction: column;
}
</style>
