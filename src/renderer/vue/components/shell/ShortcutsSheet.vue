<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from '../ui/BaseModal.vue';
import { useShortcuts } from '../../composables/useShortcuts';
import { SHORTCUT_GROUPS, SHORTCUTS } from '../../shell/shortcuts';

const { t } = useI18n();
const shortcuts = useShortcuts();

const open = computed({
    get: () => shortcuts.state.open,
    set: (value: boolean) => {
        shortcuts.state.open = value;
    },
});
</script>

<template>
    <BaseModal v-model:open="open" width="large" scrolls :title="t('shortcuts.title')">
        <div class="shortcuts">
            <section v-for="group in SHORTCUT_GROUPS" :key="group" class="shortcuts__group" :aria-label="t(`shortcuts.group.${group}`)">
                <h3 class="shortcuts__title">{{ t(`shortcuts.group.${group}`) }}</h3>
                <dl class="shortcuts__list">
                    <div v-for="shortcut in SHORTCUTS[group]" :key="shortcut.label" class="shortcuts__row">
                        <dt class="shortcuts__keys">
                            <template v-for="(combo, index) in shortcut.keys" :key="index">
                                <span v-if="index > 0" class="shortcuts__or">{{ t('shortcuts.or') }}</span>
                                <kbd v-for="key in combo" :key="key" class="shortcuts__key">{{ key }}</kbd>
                            </template>
                        </dt>
                        <dd class="shortcuts__label">{{ t(shortcut.label) }}</dd>
                    </div>
                </dl>
            </section>
        </div>
    </BaseModal>
</template>

<style scoped>
.shortcuts {
    columns: 2 18rem;
    column-gap: var(--space-6);
}

.shortcuts__group {
    break-inside: avoid;
    margin-bottom: var(--space-5);
}

.shortcuts__title {
    margin-bottom: var(--space-2);
    padding-bottom: var(--space-1);
    border-bottom: var(--rule) solid var(--color-rule);
    font: 600 var(--text-ui) / 1.4 var(--font-sleeve);
}

.shortcuts__list {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
}

.shortcuts__row {
    display: grid;
    grid-template-columns: 7.5rem minmax(0, 1fr);
    align-items: baseline;
    gap: var(--space-3);
}

.shortcuts__keys {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.1875rem;
}

.shortcuts__key {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1.375rem;
    height: 1.375rem;
    padding: 0 0.3125rem;
    border: var(--rule) solid var(--color-rule-strong);
    border-radius: var(--radius-tag);
    background: var(--color-bg);
    font: 500 var(--text-meta) / 1 var(--font-sleeve);
}

.shortcuts__or {
    color: var(--color-muted);
    font-size: var(--text-small);
}

.shortcuts__label {
    font-size: var(--text-meta);
}
</style>
