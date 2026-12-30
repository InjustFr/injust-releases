<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { Appearance, Language, LibraryView, SettingsView } from '../../../../contract/views';
import AppearancePicker from '../components/settings/AppearancePicker.vue';
import SettingsArtist from '../components/settings/SettingsArtist.vue';
import SettingsPublishing from '../components/settings/SettingsPublishing.vue';
import SettingsTaskSharing from '../components/settings/SettingsTaskSharing.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseSelect, { type SelectOption } from '../components/ui/BaseSelect.vue';
import BaseSwitch from '../components/ui/BaseSwitch.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { localToday } from '../../domain/dates/days';
import { fileSize } from '../../domain/files/size';
import { pathCrumbs } from '../../domain/library/roots';
import { useApi } from '../../application/useApi';
import { useDataActions } from '../../application/useDataActions';
import { useDayFormat } from '../../application/useDayFormat';
import { rememberSession, useSession } from '../../application/useSession';
import { useShortcuts } from '../../application/useShortcuts';
import { useToast } from '../../application/useToast';
import { useToday } from '../../application/useToday';
import { backupErrorText } from '../../domain/settings/backupStatus';
import { rememberLanguageChange, takeLanguageChange } from '../../domain/settings/languageNotice';
import { translatorOf } from '../../application/useTranslator';

const i18n = useI18n();
const { t } = i18n;
const translator = translatorOf({ t: (key, params) => t(key, params), te: (key) => i18n.te(key) });
const api = useApi();
const router = useRouter();
const toast = useToast();
const session = useSession();
const format = useDayFormat();
const today = useToday();
const data = useDataActions();
const shortcuts = useShortcuts();

const settings = ref<SettingsView | null>(null);
const library = ref<LibraryView | null>(null);
const busy = ref<'backup' | 'export' | null>(null);

const report = (error: unknown): void => {
    toast.failure(error, t('common.unexpected'));
};

void api.load('show-settings', {}, settings, report).catch(report);
void api.load('show-library', {}, library).catch(() => undefined);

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

const backupEnabled = computed<boolean>({
    get: () => settings.value?.backup.enabled ?? false,
    set: (value) => {
        void data.configureBackup(value);
    },
});

const backupFolder = computed(() => {
    const folder = settings.value?.backup.folder ?? null;
    return folder === null ? null : pathCrumbs(folder, settings.value?.backup.displayFolder ?? null).join(' › ');
});

const timeFormat = computed(
    () => new Intl.DateTimeFormat(session.value?.language === 'fr' ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit' }),
);

function when(instant: string): string {
    const date = new Date(instant);
    const day = localToday(date);
    const time = timeFormat.value.format(date);
    return day === today.value
        ? t('settings.when.today', { time })
        : t('settings.when.on', { day: format.value.day(day, today.value), time });
}

const backupStatus = computed(() => {
    const backup = settings.value?.backup;
    if (backup === undefined) {
        return null;
    }
    if (backup.lastError !== null && backup.lastBackupAt !== null) {
        const message = backupErrorText(backup.lastError, backupFolder.value ?? '', translator);
        return { failed: true, text: t('settings.backups.failed', { when: when(backup.lastBackupAt), message }) };
    }
    if (backup.lastBackupAt !== null) {
        return { failed: false, text: t('settings.backups.last', { when: when(backup.lastBackupAt) }) };
    }
    return { failed: false, text: t('settings.backups.never') };
});

const librarySummary = computed(() => {
    const roots = library.value?.roots ?? [];
    if (roots.length === 0) {
        return t('library.summaryNone');
    }
    const links = roots.reduce((sum, root) => sum + root.linkCount, 0) + (library.value?.outsideRoots.count ?? 0);
    return t('library.summary', { names: format.value.list(roots.map((root) => root.name)), n: format.value.number(links) }, links);
});

const database = computed(() => {
    const view = settings.value?.database;
    if (view === undefined) {
        return null;
    }
    const slash = view.displayPath.lastIndexOf('/');
    const size = fileSize(view.sizeBytes);
    return {
        folder: view.displayPath.slice(0, slash + 1),
        file: t('settings.data.file', {
            name: view.displayPath.slice(slash + 1),
            size: t(size.key, { n: format.value.number(size.value, size.digits) }),
        }),
    };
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

async function run(kind: 'backup' | 'export', action: () => Promise<void>): Promise<void> {
    if (busy.value !== null) {
        return;
    }
    busy.value = kind;
    try {
        await action();
    } finally {
        busy.value = null;
    }
}

function showDataFolder(): void {
    api.act('open-data-folder', {}).catch(report);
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
            <section class="settings__row" aria-labelledby="settings-language">
                <h2 id="settings-language" class="settings__label">{{ t('settings.language.title') }}</h2>
                <div class="settings__control">
                    <BaseSelect v-model="language" :options="languageOptions" :label="t('settings.language.title')" />
                </div>
            </section>
            <section class="settings__row" aria-labelledby="settings-appearance">
                <h2 id="settings-appearance" class="settings__label">{{ t('settings.appearance.title') }}</h2>
                <div class="settings__control">
                    <AppearancePicker v-model="appearance" :label="t('settings.appearance.title')" />
                </div>
            </section>
            <SettingsArtist :settings="settings" />
            <section class="settings__row" aria-labelledby="settings-library">
                <h2 id="settings-library" class="settings__label">{{ t('settings.library.title') }}</h2>
                <div class="settings__control settings__control--inline">
                    <p class="settings__text tnum">{{ librarySummary }}</p>
                    <BaseButton size="compact" @click="router.push('/library')">{{ t('settings.library.open') }}</BaseButton>
                </div>
            </section>
            <SettingsPublishing :settings="settings" />

            <section class="settings__row settings__row--ruled" aria-labelledby="settings-backups">
                <h2 id="settings-backups" class="settings__label">{{ t('settings.backups.title') }}</h2>
                <div class="settings__control">
                    <label class="settings__switch">
                        <BaseSwitch id="settings-backup-switch" v-model="backupEnabled" />
                        <span>{{ t('settings.backups.auto') }}</span>
                    </label>
                    <div class="settings__line">
                        <span class="settings__term">{{ t('settings.backups.folder') }}</span>
                        <span
                            :class="['settings__value', { 'settings__value--none': backupFolder === null }]"
                            :title="settings.backup.folder ?? undefined"
                            >{{ backupFolder ?? t('settings.backups.noFolder') }}</span
                        >
                        <BaseButton size="compact" @click="data.chooseBackupFolder()">{{ t('settings.backups.choose') }}</BaseButton>
                    </div>
                    <p class="settings__notes">{{ t('settings.backups.policy') }}</p>
                    <div class="settings__line">
                        <p
                            v-if="backupStatus !== null"
                            :class="['settings__status', { 'settings__status--failed': backupStatus.failed }]"
                            :role="backupStatus.failed ? 'alert' : undefined"
                        >
                            {{ backupStatus.text }}
                        </p>
                        <BaseButton
                            size="compact"
                            :disabled="!settings.backup.enabled"
                            :loading="busy === 'backup'"
                            @click="run('backup', data.backUpNow)"
                            >{{ t('settings.backups.now') }}</BaseButton
                        >
                    </div>
                </div>
            </section>

            <SettingsTaskSharing :settings="settings" />

            <section class="settings__row settings__row--ruled" aria-labelledby="settings-data">
                <h2 id="settings-data" class="settings__label">{{ t('settings.data.title') }}</h2>
                <div class="settings__control">
                    <div v-if="database !== null" class="settings__line">
                        <p class="settings__path">
                            <span>{{ database.folder }}</span>
                            <span class="tnum">{{ database.file }}</span>
                        </p>
                        <BaseButton size="compact" @click="showDataFolder">{{ t('common.showInFinder') }}</BaseButton>
                    </div>
                    <p class="settings__notes">{{ t('settings.data.help') }}</p>
                    <div class="settings__actions">
                        <BaseButton :loading="busy === 'export'" @click="run('export', data.exportData)">{{
                            t('settings.data.export')
                        }}</BaseButton>
                        <BaseButton @click="data.restore()">{{ t('settings.data.restore') }}</BaseButton>
                    </div>
                </div>
            </section>

            <section class="settings__row settings__row--ruled" aria-labelledby="settings-about">
                <h2 id="settings-about" class="settings__label">{{ t('settings.about.title') }}</h2>
                <div class="settings__control">
                    <p class="settings__text tnum">{{ t('settings.about.versions', settings.versions) }}</p>
                    <div class="settings__links">
                        <RouterLink class="settings__link" to="/credits">{{ t('settings.about.credits') }} ›</RouterLink>
                        <button type="button" class="settings__link" @click="shortcuts.open()">
                            {{ t('settings.about.shortcuts') }} ›
                        </button>
                    </div>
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
    gap: var(--space-3);
    min-width: 0;
}

.settings__control--inline {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    align-self: center;
}

.settings__text {
    max-width: var(--measure);
}

.settings__switch {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    padding-top: var(--space-2);
    font-weight: 500;
    cursor: pointer;
}

.settings__line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
    align-self: stretch;
}

.settings__term {
    color: var(--color-muted);
    font-size: var(--text-meta);
}

.settings__value {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    font-weight: 500;
}

.settings__value--none {
    color: var(--color-muted);
    font-weight: 400;
}

.settings__notes {
    max-width: var(--measure);
    color: var(--color-muted);
    font: 400 var(--notes-small) / 1.6 var(--font-notes);
}

.settings__status {
    flex: 1;
    min-width: 0;
    max-width: var(--measure);
}

.settings__status--failed {
    color: var(--color-missing);
}

.settings__path {
    display: flex;
    flex: 1 1 18rem;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
}

.settings__actions,
.settings__links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-5);
}

.settings__actions {
    gap: var(--space-2);
}

.settings__link {
    padding: 0;
    border: none;
    background: none;
    color: var(--color-ink);
    font: 500 var(--text-ui) / 1.4 var(--font-sleeve);
    text-decoration: none;
    cursor: pointer;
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
