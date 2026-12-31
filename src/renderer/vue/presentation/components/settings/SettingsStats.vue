<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SettingsView } from '../../../../../contract/views';
import { useStatsConnection } from '../../../application/useStatsConnection';
import { STATS_TOKEN_MAX } from '../../../domain/forms/limits';
import BaseButton from '../ui/BaseButton.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';
import SettingsStatsSignIn from './SettingsStatsSignIn.vue';

const props = defineProps<{ settings: SettingsView }>();

const { t } = useI18n();
const { connecting, failure, when, connect, disconnect } = useStatsConnection();

const connection = computed(() => props.settings.statsConnections.find((entry) => entry.platform === 'instagram'));
const signIns = computed(() =>
    props.settings.statsConnections.flatMap((entry) =>
        entry.platform === 'instagram' ? [] : [{ platform: entry.platform, connection: entry }],
    ),
);
const token = ref('');
const replacing = ref(false);
const field = ref<InstanceType<typeof TextInput> | null>(null);

async function replace(): Promise<void> {
    replacing.value = true;
    await nextTick();
    field.value?.focus();
}

const state = computed(() => connection.value?.state ?? 'disconnected');
const asksToken = computed(() => state.value !== 'connected' || replacing.value);
const status = computed(() => {
    const current = connection.value;
    if (current === undefined || current.state === 'disconnected') {
        return t('stats.connection.off');
    }
    if (current.state === 'needs_token') {
        return t('stats.connection.needsToken');
    }
    if (current.lastUpdateAt !== null) {
        return t('stats.connection.on', { when: when(current.lastUpdateAt) });
    }
    if (current.running) {
        return t('stats.connection.first');
    }
    const waiting = t('stats.connection.waiting');
    return current.error === null ? waiting : `${waiting} ${t(`errors.stats.platform_${current.error}`)}`;
});

async function save(): Promise<void> {
    const value = token.value.trim();
    if (value !== '' && (await connect(value))) {
        token.value = '';
        replacing.value = false;
    }
}
</script>

<template>
    <section class="stats-connections" aria-labelledby="settings-stats" data-test="settings-stats">
        <h2 id="settings-stats" class="stats-connections__label">{{ t('stats.connection.title') }}</h2>
        <div class="stats-connections__control">
            <h3 class="stats-connections__platform">{{ t('stats.source.instagram') }}</h3>
            <p class="stats-connections__status" role="status" data-test="stats-connection-status">{{ status }}</p>
            <form v-if="asksToken" class="stats-connections__form" @submit.prevent="save">
                <p v-if="state === 'disconnected'" class="stats-connections__notes">{{ t('stats.connection.steps') }}</p>
                <FormField v-slot="{ id, describedBy, invalid }" :label="t('stats.connection.token')" :error="failure">
                    <TextInput
                        :id="id"
                        ref="field"
                        v-model="token"
                        secret
                        :maxlength="STATS_TOKEN_MAX"
                        :described-by="describedBy"
                        :invalid="invalid"
                    />
                </FormField>
                <BaseButton type="submit" size="compact" :loading="connecting" :disabled="token.trim() === ''">{{
                    t(state === 'disconnected' ? 'stats.connection.connect' : 'stats.connection.save')
                }}</BaseButton>
            </form>
            <div v-if="state !== 'disconnected'" class="stats-connections__actions">
                <BaseButton v-if="state === 'connected' && !replacing" key="update" size="compact" @click="replace">{{
                    t('stats.connection.update')
                }}</BaseButton>
                <BaseButton key="disconnect" size="compact" @click="disconnect('instagram')">{{
                    t('stats.connection.disconnect.action')
                }}</BaseButton>
            </div>
            <SettingsStatsSignIn v-for="entry in signIns" :key="entry.platform" :platform="entry.platform" :connection="entry.connection" />
        </div>
    </section>
</template>

<style scoped>
.stats-connections {
    display: grid;
    grid-template-columns: 12rem minmax(0, 1fr);
    gap: var(--space-4);
    padding: var(--space-5) 0 var(--space-4);
    border-top: var(--rule) solid var(--color-rule);
}

.stats-connections__label {
    padding-top: var(--space-2);
    color: var(--color-muted);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.stats-connections__control,
.stats-connections__form {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-3);
    min-width: 0;
}

.stats-connections__form {
    align-self: stretch;
}

.stats-connections__platform {
    padding-top: var(--space-2);
    font-weight: 500;
}

.stats-connections__status {
    max-width: var(--measure);
}

.stats-connections__notes {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.6 var(--font-notes);
}

.stats-connections__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}

@container main (max-width: 40rem) {
    .stats-connections {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-2);
    }
}
</style>
