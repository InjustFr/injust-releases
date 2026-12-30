<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SettingsView, TaskTargetName } from '../../../../../contract/views';
import { useApi } from '../../../application/useApi';
import { useDayFormat } from '../../../application/useDayFormat';
import { useSession } from '../../../application/useSession';
import { useToast } from '../../../application/useToast';
import { useToday } from '../../../application/useToday';
import { translatorOf } from '../../../application/useTranslator';
import { localToday } from '../../../domain/dates/days';
import { MOSSYDEW_TOKEN_MAX, MOSSYDEW_URL_MAX } from '../../../domain/forms/limits';
import { taskStatusLines } from '../../../domain/settings/taskStatus';
import BaseButton from '../ui/BaseButton.vue';
import BaseRadioGroup from '../ui/BaseRadioGroup.vue';
import BaseSwitch from '../ui/BaseSwitch.vue';
import FormField from '../ui/FormField.vue';
import TextInput from '../ui/TextInput.vue';

const props = defineProps<{ settings: SettingsView }>();

const i18n = useI18n();
const { t } = i18n;
const api = useApi();
const toast = useToast();
const session = useSession();
const format = useDayFormat();
const today = useToday();
const saving = ref(false);

const translator = translatorOf({
    t: (key, params) => (typeof params['count'] === 'number' ? t(key, params, params['count']) : t(key, params)),
    te: (key) => i18n.te(key),
});

const report = (error: unknown): void => {
    toast.failure(error, t('common.unexpected'));
};

const timeFormat = computed(
    () => new Intl.DateTimeFormat(session.value?.language === 'fr' ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit' }),
);

const clock = {
    day: (instant: string): string => format.value.day(localToday(new Date(instant)), today.value),
    time: (instant: string): string => timeFormat.value.format(new Date(instant)),
    when: (instant: string): string => {
        const day = localToday(new Date(instant));
        const time = timeFormat.value.format(new Date(instant));
        return day === today.value
            ? t('settings.when.today', { time })
            : t('settings.when.on', { day: format.value.day(day, today.value), time });
    },
};

const sharing = computed(() => props.settings.taskSharing);
const lines = computed(() => taskStatusLines(sharing.value, translator, clock));

const target = ref<TaskTargetName>(sharing.value.target);
const url = ref(sharing.value.mossydewUrl ?? '');
const token = ref('');
const onMossyDew = computed(() => target.value === 'mossydew');
const targets = computed(() => [
    { value: 'super_productivity' as const, label: t('taskSharing.superProductivity') },
    { value: 'mossydew' as const, label: t('taskSharing.mossydew.name') },
]);

watch(
    () => [sharing.value.target, sharing.value.mossydewUrl] as const,
    ([next, address]) => {
        target.value = next;
        url.value = address ?? '';
    },
);

const changed = computed(
    () =>
        sharing.value.enabled &&
        (target.value !== sharing.value.target ||
            (onMossyDew.value && (url.value !== (sharing.value.mossydewUrl ?? '') || token.value !== ''))),
);

const enabled = computed<boolean>({
    get: () => sharing.value.enabled,
    set: (value) => {
        void configure(value);
    },
});

async function configure(value: boolean): Promise<void> {
    try {
        await api.change(
            'configure-task-sharing',
            !value
                ? { enabled: false }
                : onMossyDew.value
                  ? { enabled: true, target: target.value, url: url.value, token: token.value }
                  : { enabled: true, target: target.value },
        );
        token.value = '';
    } catch (error) {
        report(error);
    }
}

async function savePlugin(): Promise<void> {
    if (saving.value) {
        return;
    }
    saving.value = true;
    try {
        const result = await api.act('save-sp-plugin', {});
        if (!result.canceled) {
            toast.success(t('taskSharing.saved', { file: result.file.slice(result.file.lastIndexOf('/') + 1) }));
        }
    } catch (error) {
        report(error);
    } finally {
        saving.value = false;
    }
}

function showDataFolder(): void {
    api.act('open-data-folder', {}).catch(report);
}
</script>

<template>
    <section class="task-sharing" aria-labelledby="settings-task-sharing" data-test="settings-task-sharing">
        <h2 id="settings-task-sharing" class="task-sharing__label">{{ t('taskSharing.title') }}</h2>
        <div class="task-sharing__control">
            <label class="task-sharing__switch">
                <BaseSwitch id="settings-task-sharing-switch" v-model="enabled" />
                <span>{{ t(onMossyDew ? 'taskSharing.mossydew.switch' : 'taskSharing.switch') }}</span>
            </label>
            <p class="task-sharing__notes">{{ t(onMossyDew ? 'taskSharing.mossydew.policy' : 'taskSharing.policy') }}</p>
            <BaseRadioGroup v-model="target" :options="targets" :label="t('taskSharing.target')">
                <template #option="{ value }">
                    <template v-if="value === 'super_productivity'">
                        <BaseButton size="compact" :loading="saving" :disabled="!sharing.pluginAvailable" @click="savePlugin">{{
                            t('taskSharing.save')
                        }}</BaseButton>
                        <p v-if="!sharing.pluginAvailable" class="task-sharing__meta">{{ t('taskSharing.pluginMissing') }}</p>
                        <p class="task-sharing__notes">{{ t('taskSharing.install') }}</p>
                    </template>
                    <template v-else>
                        <FormField v-slot="{ id }" :label="t('taskSharing.mossydew.url')">
                            <TextInput
                                :id="id"
                                v-model="url"
                                :placeholder="t('taskSharing.mossydew.urlPlaceholder')"
                                :maxlength="MOSSYDEW_URL_MAX"
                            />
                        </FormField>
                        <FormField
                            v-slot="{ id, describedBy }"
                            :label="t('taskSharing.mossydew.token')"
                            :hint="t(sharing.tokenStored ? 'taskSharing.mossydew.tokenStored' : 'taskSharing.mossydew.tokenHint')"
                        >
                            <TextInput :id="id" v-model="token" secret :maxlength="MOSSYDEW_TOKEN_MAX" :described-by="describedBy" />
                        </FormField>
                    </template>
                </template>
            </BaseRadioGroup>
            <BaseButton v-if="changed" size="compact" @click="configure(true)">{{ t('taskSharing.mossydew.apply') }}</BaseButton>
            <div v-for="line in lines" :key="line.text" class="task-sharing__line">
                <p
                    :class="['task-sharing__status', `task-sharing__status--${line.tone}`]"
                    :role="line.tone === 'failed' ? 'alert' : undefined"
                    data-test="task-sharing-status"
                >
                    {{ line.text }}
                </p>
                <BaseButton v-if="line.showFolder" size="compact" @click="showDataFolder">{{ t('common.showInFinder') }}</BaseButton>
            </div>
        </div>
    </section>
</template>

<style scoped>
.task-sharing {
    display: grid;
    grid-template-columns: 12rem minmax(0, 1fr);
    gap: var(--space-4);
    padding: var(--space-5) 0 var(--space-4);
    border-top: var(--rule) solid var(--color-rule);
}

.task-sharing__label {
    padding-top: var(--space-2);
    color: var(--color-muted);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.task-sharing__control {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-3);
    min-width: 0;
}

.task-sharing__switch {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    padding-top: var(--space-2);
    font-weight: 500;
    cursor: pointer;
}

.task-sharing__notes {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.6 var(--font-notes);
}

.task-sharing__meta {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.task-sharing__line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
    align-self: stretch;
}

.task-sharing__status {
    flex: 1;
    min-width: 0;
    max-width: var(--measure);
}

.task-sharing__status--meta {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.task-sharing__status--failed {
    color: var(--color-missing);
}

@container main (max-width: 40rem) {
    .task-sharing {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-2);
    }
}
</style>
