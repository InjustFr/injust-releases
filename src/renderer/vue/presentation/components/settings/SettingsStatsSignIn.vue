<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SignInPlatform, StatsConnectionView } from '../../../../../contract/views';
import { useStatsConnection } from '../../../application/useStatsConnection';
import { STATS_TOKEN_MAX } from '../../../domain/forms/limits';
import { signInScope } from '../../../domain/stats/platforms';
import BaseButton from '../ui/BaseButton.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';

const props = defineProps<{ connection: StatsConnectionView; platform: SignInPlatform }>();

const STEPS = {
    youtube: ['stepProject', 'stepApis', 'stepPublish', 'stepClient', 'stepWarning', 'readOnly'],
    tiktok: ['stepSandbox', 'stepLoginKit', 'stepScope', 'stepUser', 'stepCopy', 'readOnly'],
} as const;
const scope = signInScope(props.platform);
const key = `stats.connection.${scope}`;

const { t } = useI18n();
const { when, signIn, cancelSignIn, disconnect } = useStatsConnection();

const clientId = ref('');
const clientSecret = ref('');
const root = ref<HTMLElement | null>(null);

const phase = computed(() => (props.connection.waiting ? 'waiting' : props.connection.state));
const incomplete = computed(() => clientId.value.trim() === '' || clientSecret.value.trim() === '');

const connected = computed(() => {
    const { state, lastUpdateAt, running, error } = props.connection;
    if (state === 'disconnected') {
        return t('stats.connection.off');
    }
    if (state === 'needs_token') {
        return t(`${key}.needsToken`);
    }
    if (lastUpdateAt !== null) {
        return t('stats.connection.on', { when: when(lastUpdateAt) });
    }
    if (running) {
        return t('stats.connection.first');
    }
    const waiting = t('stats.connection.waiting');
    return error === null ? waiting : `${waiting} ${t(`${key}.problem.${error}`)}`;
});
const status = computed(() => {
    if (props.connection.waiting) {
        return t(`${key}.waiting`);
    }
    const failure = props.connection.signInError;
    return failure === null ? connected.value : `${connected.value} ${t(`${key}.failed.${failure}`)}`;
});

watch(phase, async (next) => {
    const active = document.activeElement;
    const held = active === null || active === document.body || root.value?.contains(active) === true;
    if (next === 'connected') {
        clientId.value = '';
        clientSecret.value = '';
    }
    await nextTick();
    if (held) {
        root.value?.querySelector<HTMLElement>('[data-focus]')?.focus();
    }
});

async function connect(): Promise<void> {
    if (!incomplete.value) {
        await signIn(props.platform, { id: clientId.value.trim(), secret: clientSecret.value.trim() });
    }
}
</script>

<template>
    <div ref="root" class="stats-sign-in" :data-test="`settings-stats-${scope}`">
        <h3 class="stats-sign-in__platform">{{ t(`stats.source.${platform}`) }}</h3>
        <p class="stats-sign-in__status" role="status" :data-test="`stats-${scope}-status`">{{ status }}</p>
        <div v-if="phase === 'waiting'" class="stats-sign-in__actions">
            <BaseButton key="cancel" size="compact" data-focus @click="cancelSignIn(platform)">{{ t(`${key}.cancel`) }}</BaseButton>
        </div>
        <form v-else-if="phase === 'disconnected'" class="stats-sign-in__form" @submit.prevent="connect">
            <ol class="stats-sign-in__notes">
                <li v-for="step in STEPS[scope]" :key="step">{{ t(`${key}.${step}`) }}</li>
            </ol>
            <FormField v-slot="{ id, describedBy }" :label="t(`${key}.clientId`)">
                <TextInput :id="id" v-model="clientId" :maxlength="STATS_TOKEN_MAX" :described-by="describedBy" />
            </FormField>
            <FormField v-slot="{ id, describedBy }" :label="t(`${key}.clientSecret`)">
                <TextInput :id="id" v-model="clientSecret" secret :maxlength="STATS_TOKEN_MAX" :described-by="describedBy" />
            </FormField>
            <BaseButton type="submit" size="compact" data-focus :disabled="incomplete">{{ t(`${key}.connect`) }}</BaseButton>
        </form>
        <div v-else class="stats-sign-in__actions">
            <BaseButton v-if="phase === 'needs_token'" key="again" size="compact" data-focus @click="signIn(platform, null)">{{
                t(`${key}.again`)
            }}</BaseButton>
            <BaseButton key="disconnect" size="compact" data-focus @click="disconnect(platform)">{{
                t('stats.connection.disconnect.action')
            }}</BaseButton>
        </div>
    </div>
</template>

<style scoped>
.stats-sign-in,
.stats-sign-in__form {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    align-self: stretch;
    gap: var(--space-3);
    min-width: 0;
}

.stats-sign-in__platform {
    padding-top: var(--space-4);
    font-weight: 500;
}

.stats-sign-in__status {
    max-width: var(--measure);
}

.stats-sign-in__notes {
    max-width: var(--measure);
    padding-left: var(--space-5);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.6 var(--font-notes);
    overflow-wrap: anywhere;
    list-style: decimal;
}

.stats-sign-in__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}
</style>
