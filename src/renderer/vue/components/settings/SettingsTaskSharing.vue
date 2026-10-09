<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SettingsView } from '../../../../contract/views';
import { useApi } from '../../composables/useApi';
import { useDayFormat } from '../../composables/useDayFormat';
import { useSession } from '../../composables/useSession';
import { useToast } from '../../composables/useToast';
import { useToday } from '../../composables/useToday';
import { translatorOf } from '../../composables/useTranslator';
import { localToday } from '../../dates/days';
import { taskStatusLines } from '../../settings/taskStatus';
import BaseButton from '../ui/BaseButton.vue';
import BaseSwitch from '../ui/BaseSwitch.vue';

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

const enabled = computed<boolean>({
    get: () => sharing.value.enabled,
    set: (value) => {
        void configure(value);
    },
});

async function configure(value: boolean): Promise<void> {
    try {
        await api.change('configure-task-sharing', { enabled: value });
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
                <span>{{ t('taskSharing.switch') }}</span>
            </label>
            <p class="task-sharing__notes">{{ t('taskSharing.policy') }}</p>
            <BaseButton size="compact" :loading="saving" :disabled="!sharing.pluginAvailable" @click="savePlugin">{{
                t('taskSharing.save')
            }}</BaseButton>
            <p v-if="!sharing.pluginAvailable" class="task-sharing__meta">{{ t('taskSharing.pluginMissing') }}</p>
            <p class="task-sharing__notes">{{ t('taskSharing.install') }}</p>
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
