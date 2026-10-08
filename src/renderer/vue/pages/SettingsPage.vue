<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { Appearance, Language, SettingsView } from '../../../contract/views';
import AppearancePicker from '../components/settings/AppearancePicker.vue';
import BaseSelect, { type SelectOption } from '../components/ui/BaseSelect.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { useApi } from '../composables/useApi';
import { rememberSession, useSession } from '../composables/useSession';
import { useToast } from '../composables/useToast';
import { rememberLanguageChange, takeLanguageChange } from '../settings/languageNotice';

const { t } = useI18n();
const api = useApi();
const toast = useToast();
const session = useSession();

const settings = ref<SettingsView | null>(null);

const report = (error: unknown): void => {
    toast.error(error instanceof Error ? error.message : t('common.unexpected'));
};

void api.load('show-settings', {}, settings, report).catch(report);

const languageName = (language: Language): string => t(`settings.language.${language}`);

const languageOptions = computed<SelectOption<Language | null>[]>(() => [
    { value: null, label: t('settings.language.follow', { language: languageName(settings.value?.systemLanguage ?? 'en') }) },
    { value: 'en', label: languageName('en') },
    { value: 'fr', label: languageName('fr') },
]);

const language = computed<Language | null>({
    get: () => settings.value?.languageSetting ?? null,
    set: (value) => {
        void chooseLanguage(value);
    },
});

const appearance = computed<Appearance>({
    get: () => settings.value?.appearance ?? 'system',
    set: (value) => {
        void chooseAppearance(value);
    },
});

async function chooseLanguage(value: Language | null): Promise<void> {
    try {
        await api.change('choose-language', { language: value });
        rememberLanguageChange();
        window.location.reload();
    } catch (error) {
        report(error);
    }
}

async function chooseAppearance(value: Appearance): Promise<void> {
    try {
        rememberSession(await api.change('choose-appearance', { appearance: value }));
    } catch (error) {
        report(error);
    }
}

onMounted(() => {
    if (takeLanguageChange() && session.value !== null) {
        toast.success(t('settings.language.changed', { language: languageName(session.value.language) }));
    }
});
</script>

<template>
    <div class="settings">
        <PageHeader :title="t('settings.title')" />
        <div v-if="settings !== null" class="settings__rows">
            <section class="settings__row">
                <h2 class="settings__label">{{ t('settings.language.title') }}</h2>
                <div class="settings__control">
                    <BaseSelect v-model="language" :options="languageOptions" :label="t('settings.language.title')" />
                </div>
            </section>
            <section class="settings__row">
                <h2 class="settings__label">{{ t('settings.appearance.title') }}</h2>
                <div class="settings__control">
                    <AppearancePicker v-model="appearance" :label="t('settings.appearance.title')" />
                </div>
            </section>
            <section class="settings__row settings__row--ruled">
                <h2 class="settings__label">{{ t('settings.about.title') }}</h2>
                <div class="settings__control">
                    <p class="settings__text tnum">{{ t('settings.about.versions', settings.versions) }}</p>
                    <RouterLink class="settings__link" to="/credits">{{ t('settings.about.credits') }} ›</RouterLink>
                </div>
            </section>
        </div>
    </div>
</template>

<style scoped>
.settings {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    max-width: 44rem;
}

.settings__rows {
    display: flex;
    flex-direction: column;
}

.settings__row {
    display: grid;
    grid-template-columns: 12rem minmax(0, 1fr);
    gap: var(--space-4);
    padding: var(--space-4) 0;
}

.settings__row--ruled {
    border-top: var(--rule) solid var(--color-rule);
    padding-top: var(--space-5);
}

.settings__label {
    padding-top: var(--space-2);
    color: var(--color-muted);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
}

.settings__control {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
    min-width: 0;
}

.settings__text {
    padding-top: var(--space-2);
    max-width: var(--measure);
}

.settings__link {
    font-weight: 500;
    text-decoration: none;
}

.settings__link:hover {
    text-decoration: underline;
    text-underline-offset: 0.1875rem;
}

@container main (max-width: 40rem) {
    .settings__row {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-2);
    }
}
</style>
