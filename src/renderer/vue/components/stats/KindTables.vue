<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { KindFiguresView, StatSource } from '../../../../contract/views';
import { STAT_SOURCES } from '../../stats/figures';
import { useStatText } from '../../composables/useStatText';

const props = defineProps<{ kinds: readonly KindFiguresView[] }>();

const { t } = useI18n();
const text = useStatText();

const tables = computed(() =>
    STAT_SOURCES.filter((source) => props.kinds.some((kind) => kind.platforms.some((platform) => platform.source === source))).map(
        (source: StatSource) => ({
            source,
            saves: source === 'instagram',
            rows: props.kinds.flatMap((kind) => {
                const platform = kind.platforms.find((entry) => entry.source === source);
                return platform === undefined ? [] : [{ kind: kind.kind, ...platform }];
            }),
        }),
    ),
);
</script>

<template>
    <div class="kind-tables">
        <table v-for="table in tables" :key="table.source" class="kind-table tnum">
            <caption class="kind-table__caption">
                {{
                    text.sourceName(table.source)
                }}
            </caption>
            <thead>
                <tr>
                    <th scope="col" class="kind-table__head kind-table__head--kind">{{ t('stats.col.kind') }}</th>
                    <th scope="col" class="kind-table__head">{{ t('stats.col.posts') }}</th>
                    <th scope="col" class="kind-table__head">{{ t('stats.col.views') }}</th>
                    <th scope="col" class="kind-table__head">{{ t('stats.col.shares') }}</th>
                    <th v-if="table.saves" scope="col" class="kind-table__head">{{ t('stats.col.saves') }}</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="row in table.rows" :key="row.kind" class="kind-table__row">
                    <th scope="row" class="kind-table__kind">{{ t(`postKinds.${row.kind}.name`) }}</th>
                    <td class="kind-table__cell">{{ text.cell(row.posts) }}</td>
                    <td class="kind-table__cell">{{ text.cell(row.medianViews) }}</td>
                    <td class="kind-table__cell">{{ text.cell(row.medianShares) }}</td>
                    <td v-if="table.saves" class="kind-table__cell">{{ text.cell(row.medianSaves) }}</td>
                </tr>
            </tbody>
        </table>
    </div>
</template>

<style scoped>
.kind-tables {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-5) var(--space-7);
}

.kind-table {
    flex: 0 1 auto;
    min-width: 0;
    border-collapse: collapse;
}

.kind-table__caption {
    padding-bottom: var(--space-2);
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
    text-align: left;
}

.kind-table__head {
    padding: 0 0 var(--space-1) var(--space-4);
    border-bottom: var(--rule) solid var(--color-rule);
    color: var(--color-muted);
    font: 500 var(--text-meta) / 1.35 var(--font-sleeve);
    text-align: right;
    white-space: nowrap;
}

.kind-table__head--kind {
    padding-left: 0;
    text-align: left;
}

.kind-table__row {
    border-bottom: var(--rule) solid var(--color-rule);
}

.kind-table__kind {
    padding: var(--space-2) 0;
    font: 500 var(--text-ui) / 1.35 var(--font-sleeve);
    text-align: left;
}

.kind-table__cell {
    padding: var(--space-2) 0 var(--space-2) var(--space-4);
    font: 400 var(--text-ui) / 1.35 var(--font-sleeve);
    text-align: right;
    white-space: nowrap;
}
</style>
