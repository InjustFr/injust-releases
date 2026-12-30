<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { barcode, BARCODE_MODULES } from '../../../domain/releases/barcode';

const props = defineProps<{ upc: string | null }>();
const emit = defineEmits<{ edit: [] }>();

const { t } = useI18n();

const QUIET = 4;
const HEIGHT = 40;
const GUARD = 45;

const code = computed(() => (props.upc === null ? null : barcode(props.upc)));
const label = computed(() => t('release.flat.upcAria', { digits: code.value?.groups.join(' ') ?? props.upc ?? '' }));
</script>

<template>
    <button v-if="code === null" type="button" class="upc-box upc-box--empty" @click="emit('edit')">
        <span v-if="upc === null">{{ t('release.flat.upcNone') }}</span>
        <span v-else class="upc-box__digits tnum">{{ upc }}</span>
    </button>
    <button v-else type="button" class="upc-box" @click="emit('edit')">
        <svg
            class="upc-box__bars"
            :viewBox="`0 0 ${BARCODE_MODULES + QUIET * 2} ${GUARD}`"
            role="img"
            :aria-label="label"
            preserveAspectRatio="none"
        >
            <rect
                v-for="bar in code.bars"
                :key="bar.x"
                :x="bar.x + QUIET"
                y="0"
                :width="bar.width"
                :height="bar.guard ? GUARD : HEIGHT"
                fill="currentColor"
                shape-rendering="crispEdges"
            />
        </svg>
        <span class="upc-box__digits tnum" aria-hidden="true">
            <span v-for="(group, index) in code.groups" :key="index">{{ group }}</span>
        </span>
    </button>
</template>

<style scoped>
.upc-box {
    display: inline-flex;
    flex-direction: column;
    flex-shrink: 0;
    align-items: stretch;
    gap: 0.125rem;
    width: 7rem;
    padding: 0;
    border: none;
    border-radius: 0;
    background: transparent;
    color: var(--color-ink);
}

.upc-box--empty {
    justify-content: center;
    min-height: 2.75rem;
    padding: var(--space-1) var(--space-2);
    border: var(--rule) dashed var(--color-subtle);
    color: var(--color-muted);
    font: 400 var(--text-small) / 1.35 var(--font-sleeve);
    text-align: center;
}

.upc-box--empty:hover {
    background: var(--color-hover);
}

.upc-box__bars {
    display: block;
    width: 100%;
    height: 2.5rem;
}

.upc-box__digits {
    display: flex;
    justify-content: space-between;
    font: 400 var(--text-small) / 1 var(--font-sleeve);
    letter-spacing: 0.04em;
}

.upc-box--empty .upc-box__digits {
    justify-content: center;
}
</style>
