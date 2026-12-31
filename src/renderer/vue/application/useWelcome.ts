import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { Language, SettingsView } from '../../../contract/views';
import { rootNameFor } from '../domain/library/roots';
import { useApi } from './useApi';
import { useLibraryView } from './useLibraryRoots';
import { rememberSession, useSession } from './useSession';
import { useToast } from './useToast';

export interface WelcomeRow {
    key: string;
    name: string;
    path: string;
    displayPath: string;
    added: boolean;
}

export function useWelcome() {
    const { t } = useI18n();
    const api = useApi();
    const router = useRouter();
    const toast = useToast();
    const session = useSession();

    const library = useLibraryView();
    const settings = ref<SettingsView | null>(null);
    void api.load('show-settings', {}, settings).catch(() => undefined);

    const extras = ref<{ name: string; path: string }[]>([]);
    const unchecked = reactive(new Set<string>());
    const errors = reactive(new Map<string, string>());
    const language = ref<Language | null>(session.value?.languageSetting ?? null);
    const starting = ref(false);

    const rows = computed<WelcomeRow[]>(() => {
        const view = library.value;
        if (view === null) {
            return [];
        }
        const known = new Set([...view.roots.map((root) => root.path), ...view.suggestedRoots.map((root) => root.path)]);
        return [
            ...view.roots.map((root) => ({ key: root.id, name: root.name, path: root.path, displayPath: root.displayPath, added: true })),
            ...view.suggestedRoots.map((root) => ({
                key: root.path,
                name: root.name,
                path: root.path,
                displayPath: root.displayPath,
                added: false,
            })),
            ...extras.value
                .filter((extra) => !known.has(extra.path))
                .map((extra) => ({ key: extra.path, name: extra.name, path: extra.path, displayPath: extra.path, added: false })),
        ];
    });

    function checkedOf(row: WelcomeRow): boolean {
        return row.added || !unchecked.has(row.path);
    }

    function setChecked(row: WelcomeRow, value: boolean): void {
        if (value) {
            unchecked.delete(row.path);
        } else {
            unchecked.add(row.path);
        }
    }

    async function addAnother(): Promise<void> {
        try {
            const chosen = await api.act('choose-paths', { purpose: 'library-root' });
            const path = chosen.paths[0];
            if (chosen.canceled || path === undefined || rows.value.some((row) => row.path === path)) {
                return;
            }
            const name = rootNameFor(
                path,
                rows.value.map((row) => row.name),
                'folder',
            );
            extras.value = [...extras.value, { name, path }];
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    async function addRoots(): Promise<boolean> {
        let added = true;
        for (const row of rows.value.filter((candidate) => !candidate.added && checkedOf(candidate))) {
            errors.delete(row.path);
            try {
                await api.change('add-library-root', { path: row.path, name: row.name });
                extras.value = extras.value.filter((extra) => extra.path !== row.path);
            } catch (error) {
                errors.set(row.path, error instanceof Error ? error.message : t('common.unexpected'));
                added = false;
            }
        }
        return added;
    }

    async function start(): Promise<void> {
        if (starting.value) {
            return;
        }
        starting.value = true;
        try {
            if (!(await addRoots())) {
                return;
            }
            rememberSession(await api.change('complete-onboarding', {}));
            if (language.value !== (session.value?.languageSetting ?? null)) {
                await api.change('choose-language', { language: language.value });
                window.location.hash = '#/next';
                window.location.reload();
                return;
            }
            await router.replace('/next');
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        } finally {
            starting.value = false;
        }
    }

    const noneFound = computed(() => library.value !== null && rows.value.length === 0);

    return { noneFound, settings, errors, language, starting, rows, checkedOf, setChecked, addAnother, start };
}
