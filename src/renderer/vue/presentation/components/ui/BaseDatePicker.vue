<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import { parseDate, type DateValue } from '@internationalized/date';
import { CalendarDays, ChevronLeft, ChevronRight, X } from '@lucide/vue';
import {
    CalendarCell,
    CalendarCellTrigger,
    CalendarGrid,
    CalendarGridBody,
    CalendarGridHead,
    CalendarGridRow,
    CalendarHeadCell,
    CalendarHeader,
    CalendarHeading,
    CalendarNext,
    CalendarPrev,
    CalendarRoot,
    PopoverContent,
    PopoverPortal,
    PopoverRoot,
    PopoverTrigger,
} from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { DayString } from '../../../../../contract/views';
import { isDay, isFriday } from '../../../domain/dates/days';
import { useDayFormat } from '../../../application/useDayFormat';
import { useToday } from '../../../application/useToday';

const props = withDefaults(
    defineProps<{
        id?: string | undefined;
        placeholder?: string | undefined;
        invalid?: boolean;
        clearable?: boolean;
        describedBy?: string | undefined;
    }>(),
    { id: undefined, placeholder: undefined, invalid: false, clearable: false, describedBy: undefined },
);

const model = defineModel<DayString | null>({ required: true });

const { t } = useI18n();
const format = useDayFormat();
const today = useToday();
const open = ref(false);

const date = computed<DateValue | null>({
    get: () => (model.value !== null && isDay(model.value) ? parseDate(model.value) : null),
    set: (value) => {
        model.value = value === null ? null : value.toString().slice(0, 10);
        open.value = false;
    },
});

const month = shallowRef<DateValue>(parseDate(model.value !== null && isDay(model.value) ? model.value : today.value));

function onOpen(next: boolean): void {
    if (next) {
        month.value = parseDate(model.value !== null && isDay(model.value) ? model.value : today.value);
    }
    open.value = next;
}

const label = computed(() => (model.value === null ? (props.placeholder ?? t('ui.date.none')) : format.value.dayYear(model.value)));

function focusDay(event: Event): void {
    const content = event.target instanceof HTMLElement ? event.target : null;
    const cells = '[data-reka-calendar-cell-trigger]:not([data-outside-view])';
    const day =
        content?.querySelector<HTMLElement>(`${cells}[data-selected]`) ??
        content?.querySelector<HTMLElement>(`${cells}[data-value="${today.value}"]`) ??
        content?.querySelector<HTMLElement>(`${cells}[data-focused]`) ??
        content?.querySelector<HTMLElement>(cells);
    if (day) {
        event.preventDefault();
        day.focus();
    }
}
</script>

<template>
    <div class="date-picker">
        <PopoverRoot :open="open" @update:open="onOpen">
            <PopoverTrigger
                :id="id"
                :class="['date-picker__field', { 'date-picker__field--empty': model === null, 'date-picker__field--invalid': invalid }]"
                :aria-describedby="describedBy"
                :aria-invalid="invalid || undefined"
            >
                <span class="date-picker__value tnum">{{ label }}</span>
                <CalendarDays class="date-picker__icon" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverPortal>
                <PopoverContent class="popover date-picker__popover" :side-offset="4" align="start" @open-auto-focus="focusDay">
                    <CalendarRoot v-slot="{ weekDays, grid }" v-model="date" v-model:placeholder="month" :week-starts-on="1" fixed-weeks>
                        <CalendarHeader class="date-picker__header">
                            <CalendarPrev class="date-picker__nav" :aria-label="t('ui.date.previousMonth')">
                                <ChevronLeft class="date-picker__nav-icon" aria-hidden="true" />
                            </CalendarPrev>
                            <CalendarHeading class="date-picker__heading" />
                            <CalendarNext class="date-picker__nav" :aria-label="t('ui.date.nextMonth')">
                                <ChevronRight class="date-picker__nav-icon" aria-hidden="true" />
                            </CalendarNext>
                        </CalendarHeader>
                        <CalendarGrid v-for="page in grid" :key="page.value.toString()" class="date-picker__grid">
                            <CalendarGridHead>
                                <CalendarGridRow class="date-picker__row">
                                    <CalendarHeadCell v-for="day in weekDays" :key="day" class="date-picker__head">{{
                                        day
                                    }}</CalendarHeadCell>
                                </CalendarGridRow>
                            </CalendarGridHead>
                            <CalendarGridBody>
                                <CalendarGridRow v-for="(week, index) in page.rows" :key="index" class="date-picker__row">
                                    <CalendarCell v-for="day in week" :key="day.toString()" :date="day" class="date-picker__cell">
                                        <CalendarCellTrigger
                                            :day="day"
                                            :month="page.value"
                                            :class="[
                                                'date-picker__day',
                                                'tnum',
                                                {
                                                    'date-picker__day--friday': isFriday(day.toString()),
                                                    'date-picker__day--today': day.toString() === today,
                                                },
                                            ]"
                                        />
                                    </CalendarCell>
                                </CalendarGridRow>
                            </CalendarGridBody>
                        </CalendarGrid>
                    </CalendarRoot>
                </PopoverContent>
            </PopoverPortal>
        </PopoverRoot>
        <button
            v-if="clearable && model !== null"
            type="button"
            class="date-picker__clear"
            :aria-label="t('ui.date.clear')"
            @click="model = null"
        >
            <X class="date-picker__clear-icon" aria-hidden="true" />
        </button>
    </div>
</template>

<style scoped>
.date-picker {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    max-width: 100%;
}

.date-picker__field {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-width: 13rem;
    height: var(--control-height);
    padding: 0 var(--space-3);
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    color: var(--color-ink);
    font: 400 var(--text-ui) / 1.4 var(--font-sleeve);
    text-align: left;
}

.date-picker__field[data-state='open'] {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: var(--focus-offset);
}

.date-picker__field--empty .date-picker__value {
    color: var(--color-muted);
}

.date-picker__field--invalid {
    border-color: var(--color-late-mark);
}

.date-picker__icon {
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
    color: var(--color-muted);
}

.date-picker__clear {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: none;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-muted);
}

.date-picker__clear:hover {
    background: var(--color-hover);
    color: var(--color-ink);
}

.date-picker__clear-icon {
    width: 1rem;
    height: 1rem;
}
</style>

<style>
.date-picker__popover {
    padding: var(--space-3);
}

.date-picker__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-2);
}

.date-picker__heading {
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.date-picker__nav {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: none;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-ink);
}

.date-picker__nav:hover {
    background: var(--color-hover);
}

.date-picker__nav-icon {
    width: 1rem;
    height: 1rem;
}

.date-picker__grid {
    border-collapse: collapse;
}

.date-picker__head {
    width: 2.25rem;
    padding-bottom: var(--space-1);
    color: var(--color-muted);
    font: 400 var(--text-meta) / 1.35 var(--font-sleeve);
}

.date-picker__cell {
    padding: 0.0625rem;
    text-align: center;
}

.date-picker__day {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.125rem;
    height: 2.125rem;
    border-radius: var(--radius-control);
    font: 400 var(--text-meta) / 1 var(--font-sleeve);
    outline: none;
}

.date-picker__day:hover {
    background: var(--color-hover);
}

.date-picker__day:focus-visible {
    outline: var(--focus-width) solid var(--color-ink);
    outline-offset: calc(-1 * var(--focus-width));
}

.date-picker__day--friday {
    font-weight: 600;
    text-decoration: underline var(--rule-friday);
    text-underline-offset: 0.25rem;
}

.date-picker__day--today {
    box-shadow: inset 0 0 0 var(--rule) var(--color-ink);
}

.date-picker__day[data-outside-view] {
    color: var(--color-muted);
}

.date-picker__day[data-selected] {
    background: var(--color-ink);
    color: var(--color-on-ink);
}
</style>
