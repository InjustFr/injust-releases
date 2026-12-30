<script setup lang="ts">
import { computed } from 'vue';
import { Check } from '@lucide/vue';
import { CheckboxIndicator, CheckboxRoot } from 'reka-ui';
import { useI18n } from 'vue-i18n';
import type { WorkStatus } from '../../../../../contract/views';

const props = withDefaults(
    defineProps<{
        status: WorkStatus;
        label: string;
        late?: boolean;
        automatic?: boolean;
        locked?: boolean;
        description?: string | null;
    }>(),
    { late: false, automatic: false, locked: false, description: null },
);

const emit = defineEmits<{ toggle: [status: WorkStatus] }>();

const { t } = useI18n();

const checked = computed<boolean | 'indeterminate'>(() =>
    props.status === 'done' ? true : props.status === 'in_progress' ? 'indeterminate' : false,
);
const inert = computed(() => props.automatic || props.locked);
const describedAs = computed(() => {
    if (props.description !== null) {
        return props.description;
    }
    if (props.locked) {
        return t('ui.lockedDesc');
    }
    if (props.status === 'in_progress') {
        return t('ui.inProgressDesc');
    }
    return props.status === 'skipped' ? t('ui.skippedDesc') : undefined;
});

function toggle(): void {
    if (!inert.value) {
        emit('toggle', props.status === 'done' ? 'todo' : 'done');
    }
}
</script>

<template>
    <CheckboxRoot
        :model-value="checked"
        :disabled="inert"
        :aria-label="label"
        :aria-description="describedAs"
        :class="[
            'status-check',
            `status-check--${status}`,
            { 'status-check--late': late, 'status-check--automatic': automatic, 'status-check--locked': locked },
        ]"
        @update:model-value="toggle"
    >
        <span class="status-check__box" aria-hidden="true">
            <CheckboxIndicator v-if="status === 'done'" class="status-check__indicator" force-mount>
                <Check class="status-check__glyph" :stroke-width="3" />
            </CheckboxIndicator>
            <svg v-if="status === 'skipped'" class="status-check__cut" viewBox="0 0 16 16">
                <line x1="1" y1="15" x2="15" y2="1" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" />
            </svg>
        </span>
    </CheckboxRoot>
</template>

<style scoped>
.status-check {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: none;
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--color-ink);
}

.status-check:focus-visible {
    outline-offset: 0;
}

.status-check__box {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1rem;
    height: 1rem;
    overflow: hidden;
    border: var(--rule) solid var(--color-subtle);
    border-radius: var(--radius-box);
    background: transparent;
    transition: background var(--duration-overlay) var(--ease-out);
}

.status-check--in_progress .status-check__box {
    background: linear-gradient(to top, var(--color-ink) 50%, transparent 50%);
}

.status-check--done .status-check__box {
    border-color: var(--color-ink);
    background: var(--color-ink);
}

.status-check--late .status-check__box {
    border: var(--rule-friday) solid var(--color-late-mark);
}

.status-check--automatic .status-check__box,
.status-check--locked .status-check__box {
    border-style: dashed;
}

.status-check--automatic.status-check--done .status-check__box {
    border-style: solid;
}

.status-check__indicator {
    display: inline-flex;
    color: var(--color-on-ink);
}

.status-check__glyph {
    width: 0.75rem;
    height: 0.75rem;
}

.status-check__cut {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    color: var(--color-subtle);
}
</style>
