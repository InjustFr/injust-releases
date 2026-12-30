<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { DayString, StatGroupRowView, StatGroupTableView } from '../../../../../contract/views';
import { useDayFormat } from '../../../application/useDayFormat';
import { useStatText } from '../../../application/useStatText';
import StatTableFrame from './StatTableFrame.vue';

const props = defineProps<{
    tables: readonly StatGroupTableView[];
    title: string;
    column: string;
    nameOf: (row: StatGroupRowView) => string;
    today: DayString;
}>();

const { t } = useI18n();
const text = useStatText();
const format = useDayFormat();

const bestNote = (best: NonNullable<StatGroupRowView['best']>): string =>
    [best.song, best.day === null ? null : format.value.day(best.day, props.today)].filter((part) => part !== null).join(', ');
</script>

<template>
    <div class="group-tables">
        <StatTableFrame
            v-for="table in tables"
            :key="table.source"
            :label="t('stats.tableLabel', { title, source: text.sourceName(table.source) })"
        >
            <caption>
                {{
                    t('stats.coverage', { source: text.sourceName(table.source), day: format.day(table.asOf, today) })
                }}
            </caption>
            <thead>
                <tr>
                    <th scope="col">{{ column }}</th>
                    <th scope="col">{{ t('stats.col.videos') }}</th>
                    <th scope="col">{{ t('stats.col.medianViews') }}</th>
                    <th scope="col">{{ t('stats.col.best') }}</th>
                    <th scope="col">{{ t('stats.col.engagement') }}</th>
                    <th v-if="table.source === 'instagram'" scope="col">{{ t('stats.col.sharesPer100') }}</th>
                    <th scope="col">{{ t('stats.col.recent') }}</th>
                    <th scope="col">{{ t('stats.col.previous') }}</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="row in table.rows" :key="row.id ?? ''">
                    <th scope="row">{{ nameOf(row) }}</th>
                    <td>{{ text.cell(row.videos) }}</td>
                    <td>
                        {{ text.cell(row.views.median) }}
                        <span class="stat-note">{{ text.videos(row.views.videos) }}</span>
                    </td>
                    <td>
                        {{ text.cell(row.best?.views) }}
                        <span v-if="row.best !== null" class="stat-note">{{ bestNote(row.best) }}</span>
                    </td>
                    <td>
                        {{ text.rate(row.engagement.rate) }}
                        <span class="stat-note">{{ text.videos(row.engagement.videos) }}</span>
                    </td>
                    <td v-if="table.source === 'instagram'">
                        {{ text.decimal(row.sharesPer100?.rate) }}
                        <span class="stat-note">{{ text.videos(row.sharesPer100?.videos ?? 0) }}</span>
                    </td>
                    <td>
                        {{ text.cell(row.recent.median) }}
                        <span class="stat-note">{{ text.videos(row.recent.videos) }}</span>
                    </td>
                    <td>
                        {{ text.cell(row.previous.median) }}
                        <span class="stat-note">{{ text.videos(row.previous.videos) }}</span>
                    </td>
                </tr>
            </tbody>
        </StatTableFrame>
    </div>
</template>

<style scoped>
.group-tables {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    min-width: 0;
}
</style>
