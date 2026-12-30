<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Language } from '../../../../contract/views';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseCheckbox from '../components/ui/BaseCheckbox.vue';
import BaseSelect, { type SelectOption } from '../components/ui/BaseSelect.vue';
import FieldError from '../components/ui/FieldError.vue';
import { useWelcome } from '../../application/useWelcome';

const { t } = useI18n();
const { noneFound, settings, errors, language, starting, rows, checkedOf, setChecked, addAnother, start } = useWelcome();

const languageName = (value: Language): string => t(`settings.language.${value}`);

const languageOptions = computed<SelectOption<Language | null>[]>(() => [
    { value: null, label: t('settings.language.follow', { language: languageName(settings.value?.systemLanguage ?? 'en') }) },
    { value: 'en', label: languageName('en') },
    { value: 'fr', label: languageName('fr') },
]);
</script>

<template>
    <div class="welcome">
        <header class="welcome__header">
            <h1 class="welcome__wordmark">injust</h1>
            <p class="welcome__lede">{{ t('welcome.lede') }}</p>
        </header>

        <section class="welcome__section" aria-labelledby="welcome-where">
            <h2 id="welcome-where" class="welcome__title">{{ t('welcome.where') }}</h2>
            <p class="welcome__help">{{ t('welcome.whereHelp') }}</p>
            <p v-if="noneFound" class="welcome__help">{{ t('welcome.noneFound') }}</p>
            <ul v-else class="welcome__roots" :aria-label="t('welcome.folders')">
                <li v-for="row in rows" :key="row.key" class="welcome__root">
                    <div class="welcome__root-line">
                        <BaseCheckbox
                            class="welcome__check"
                            :model-value="checkedOf(row)"
                            :label="row.name"
                            :disabled="row.added"
                            @update:model-value="setChecked(row, $event)"
                        />
                        <span class="welcome__path" :title="row.path">{{ row.displayPath }}</span>
                        <span v-if="row.added" class="welcome__added">{{ t('welcome.added') }}</span>
                    </div>
                    <FieldError v-if="errors.has(row.path)">{{ errors.get(row.path) }}</FieldError>
                </li>
            </ul>
            <div>
                <BaseButton :variant="noneFound ? 'primary' : 'secondary'" @click="addAnother">{{
                    noneFound ? t('welcome.chooseFolder') : t('welcome.addAnother')
                }}</BaseButton>
            </div>
        </section>

        <section class="welcome__language">
            <span class="welcome__label">{{ t('welcome.language') }}</span>
            <BaseSelect v-model="language" class="welcome__select" :options="languageOptions" :label="t('welcome.language')" />
        </section>

        <footer class="welcome__footer">
            <BaseButton :variant="noneFound ? 'secondary' : 'primary'" :loading="starting" @click="start">{{
                t('welcome.start')
            }}</BaseButton>
            <p class="welcome__promise">{{ t('welcome.promise') }}</p>
        </footer>
    </div>
</template>

<style scoped>
.welcome {
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
    max-width: 40rem;
    padding: var(--space-5) 0 var(--space-8);
}

.welcome__header {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.welcome__wordmark {
    font: 700 3rem / 1 var(--font-sleeve);
    letter-spacing: -0.02em;
}

.welcome__lede {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-lede) / 1.6 var(--font-notes);
}

.welcome__section {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-3);
}

.welcome__title {
    font: 600 var(--text-section) / 1.2 var(--font-sleeve);
    letter-spacing: -0.01em;
}

.welcome__help {
    max-width: var(--measure);
    font: 400 var(--notes) / 1.6 var(--font-notes);
}

.welcome__roots {
    display: flex;
    flex-direction: column;
    align-self: stretch;
}

.welcome__root {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-2) 0;
}

.welcome__root-line {
    display: grid;
    grid-template-columns: 9rem minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
}

.welcome__check :deep(.checkbox__label) {
    font-weight: 600;
}

.welcome__path {
    overflow: hidden;
    color: var(--color-muted);
    font-size: var(--text-meta);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.welcome__added {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.welcome__language {
    display: grid;
    grid-template-columns: 9rem minmax(0, 18rem);
    align-items: center;
    gap: var(--space-3);
}

.welcome__label {
    font-weight: 500;
}

.welcome__footer {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-3);
}

.welcome__promise {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

@container main (max-width: 48rem) {
    .welcome__root-line {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-1);
    }

    .welcome__path {
        padding-left: var(--space-6);
    }

    .welcome__language {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
