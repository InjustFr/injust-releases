<script setup lang="ts">
import { computed, nextTick, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { Platform, PublishingSettingsView, SettingsView } from '../../../../../contract/views';
import BaseCheckbox from '../ui/BaseCheckbox.vue';
import BaseSelect, { type SelectOption } from '../ui/BaseSelect.vue';
import {
    EVERY_DAYS_CHOICES,
    lastTicked,
    PLATFORMS,
    postFirstOn,
    shootBatchChoices,
    togglePlatform,
    WEEK_POSTS_CHOICES,
    withChange,
} from '../../../domain/publishing/settingsForm';
import { useApi } from '../../../application/useApi';
import { useToast } from '../../../application/useToast';

const props = defineProps<{ settings: SettingsView }>();

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const route = useRoute();

type CountKey = 'dayBefore' | 'releaseDay' | 'dayAfter';
const COUNTS: readonly CountKey[] = ['dayBefore', 'releaseDay', 'dayAfter'];

const current = computed(() => props.settings.publishing);

async function save(next: PublishingSettingsView): Promise<void> {
    try {
        await api.change('configure-publishing', { ...next, platforms: [...next.platforms] });
        toast.success(t('settings.publishing.saved'));
    } catch (error) {
        toast.failure(error, t('common.unexpected'));
    }
}

const everyOptions = computed<SelectOption<string>[]>(() =>
    EVERY_DAYS_CHOICES.map((n) => ({ value: String(n), label: t('settings.publishing.every', { n }, n) })),
);
const countOptions = computed<SelectOption<string>[]>(() =>
    WEEK_POSTS_CHOICES.map((n) => ({ value: String(n), label: t('settings.publishing.count', { n }, n) })),
);
const shootOptions = computed<SelectOption<string>[]>(() =>
    shootBatchChoices(current.value.shootBatch).map((n) => ({ value: String(n), label: t('settings.publishing.shootCount', { n }, n) })),
);
const shoot = computed({
    get: () => String(current.value.shootBatch),
    set: (value: string) => void save(withChange(current.value, 'shootBatch', Number(value))),
});
const firstOptions = computed<SelectOption<string>[]>(() =>
    current.value.platforms.map((platform) => ({ value: platform, label: t(`publishing.platform.${platform}`) })),
);

const every = computed({
    get: () => String(current.value.everyDays),
    set: (value: string) => void save(withChange(current.value, 'everyDays', Number(value))),
});

const countModel = (key: CountKey) =>
    computed({
        get: () => String(current.value[key]),
        set: (value: string) => void save(withChange(current.value, key, Number(value))),
    });
const counts = { dayBefore: countModel('dayBefore'), releaseDay: countModel('releaseDay'), dayAfter: countModel('dayAfter') };

const first = computed({
    get: () => current.value.platforms[0] ?? 'instagram',
    set: (value: string) => {
        const platform = PLATFORMS.find((candidate) => candidate === value);
        if (platform !== undefined) {
            void save(withChange(current.value, 'platforms', postFirstOn(current.value.platforms, platform)));
        }
    },
});

const ticked = (platform: Platform) =>
    computed({
        get: () => current.value.platforms.includes(platform),
        set: (on: boolean) => void save(withChange(current.value, 'platforms', togglePlatform(current.value.platforms, platform, on))),
    });
const tickedModels = { instagram: ticked('instagram'), tiktok: ticked('tiktok'), youtube_shorts: ticked('youtube_shorts') };

onMounted(() => {
    if (route.hash === '#publishing') {
        void nextTick(() => document.getElementById('publishing')?.scrollIntoView({ block: 'start' }));
    }
});
</script>

<template>
    <section id="publishing" class="settings-publishing" aria-labelledby="settings-publishing">
        <h2 id="settings-publishing" class="settings-publishing__label">{{ t('settings.publishing.title') }}</h2>
        <div class="settings-publishing__control">
            <div class="settings-publishing__field">
                <span class="settings-publishing__term">{{ t('settings.publishing.videos') }}</span>
                <BaseSelect v-model="every" :options="everyOptions" :label="t('settings.publishing.videos')" data-test="every" />
            </div>
            <div class="settings-publishing__field">
                <span class="settings-publishing__term">{{ t('settings.publishing.window') }}</span>
                <div class="settings-publishing__counts">
                    <div v-for="key in COUNTS" :key="key" class="settings-publishing__count">
                        <BaseSelect
                            v-model="counts[key].value"
                            class="settings-publishing__small"
                            :options="countOptions"
                            :label="t(`settings.publishing.${key}`)"
                            :data-test="key"
                        />
                        <span>{{ t(`settings.publishing.${key}`) }}</span>
                    </div>
                </div>
            </div>
            <div class="settings-publishing__field" role="group" :aria-label="t('settings.publishing.platforms')">
                <span class="settings-publishing__term">{{ t('settings.publishing.platforms') }}</span>
                <div class="settings-publishing__platforms">
                    <BaseCheckbox
                        v-for="platform in PLATFORMS"
                        :key="platform"
                        v-model="tickedModels[platform].value"
                        :label="t(`publishing.platform.${platform}`)"
                        :disabled="lastTicked(current.platforms, platform)"
                    />
                </div>
            </div>
            <div class="settings-publishing__field">
                <span class="settings-publishing__term">{{ t('settings.publishing.first') }}</span>
                <BaseSelect v-model="first" :options="firstOptions" :label="t('settings.publishing.first')" data-test="first" />
            </div>
            <div class="settings-publishing__field">
                <span class="settings-publishing__term">{{ t('settings.publishing.shoot') }}</span>
                <BaseSelect v-model="shoot" :options="shootOptions" :label="t('settings.publishing.shoot')" data-test="shoot" />
            </div>
            <p class="settings-publishing__notes">{{ t('settings.publishing.help') }}</p>
        </div>
    </section>
</template>

<style scoped>
.settings-publishing {
    display: grid;
    grid-template-columns: 12rem minmax(0, 1fr);
    gap: var(--space-4);
    padding: var(--space-5) 0 var(--space-4);
    border-top: var(--rule) solid var(--color-rule);
}

.settings-publishing__label {
    padding-top: var(--space-2);
    color: var(--color-muted);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.settings-publishing__control {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
}

.settings-publishing__field {
    display: grid;
    grid-template-columns: 9rem minmax(0, 1fr);
    align-items: start;
    gap: var(--space-2) var(--space-4);
}

.settings-publishing__term {
    padding-top: var(--space-2);
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.settings-publishing__counts {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.settings-publishing__count {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
}

.settings-publishing__count :deep(.select) {
    min-width: 9rem;
}

.settings-publishing__platforms {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-5);
    padding-top: var(--space-2);
}

.settings-publishing__notes {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.6 var(--font-notes);
}

@container main (max-width: 40rem) {
    .settings-publishing,
    .settings-publishing__field {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-2);
    }
}
</style>
