import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { LinkSuggestionView, LinkSuggestionsView, ReleaseType } from '../../../contract/views';
import { acceptedItems, defaultSuggestionSelection, songsGainingMasters, type SuggestionGroup } from '../domain/library/suggestions';
import { useApi } from './useApi';
import { rememberFreshLinks } from './useLinkFiles';
import { useLinkSuggestions } from './useLinkSuggestions';
import { useToast } from './useToast';

export function useSuggestionScan() {
    const { t } = useI18n();
    const api = useApi();
    const router = useRouter();
    const toast = useToast();
    const dialog = useLinkSuggestions();

    const view = ref<LinkSuggestionsView | null>(null);
    const rootName = ref('');
    const types = ref(new Map<string, ReleaseType>());
    const scanning = ref(false);
    const saving = ref(false);
    const selection = ref(new Set<string>());
    let run = 0;

    const chosen = computed(() => (view.value?.suggestions ?? []).filter((suggestion) => selection.value.has(suggestion.key)).length);

    async function scan(): Promise<void> {
        run += 1;
        const current = run;
        const rootId = dialog.state.rootId;
        view.value = null;
        selection.value = new Set();
        if (rootId === null) {
            return;
        }
        scanning.value = true;
        try {
            const library = await api.get('show-library', {});
            rootName.value = library.roots.find((root) => root.id === rootId)?.name ?? '';
            const [found, releases] = await Promise.all([api.get('scan-link-suggestions', { rootId }), api.get('list-releases', {})]);
            if (current !== run) {
                return;
            }
            types.value = new Map(releases.releases.map((release) => [release.id, release.type]));
            rootName.value = found.root.name;
            view.value = found;
            selection.value = defaultSuggestionSelection(found.suggestions);
        } catch (error) {
            if (current === run) {
                toast.failure(error, t('common.unexpected'));
                dialog.state.open = false;
            }
        } finally {
            if (current === run) {
                scanning.value = false;
            }
        }
    }

    function setSelected(suggestion: LinkSuggestionView, value: boolean): void {
        const next = new Set(selection.value);
        if (value) {
            next.add(suggestion.key);
        } else {
            next.delete(suggestion.key);
        }
        selection.value = next;
    }

    const allSelected = (group: SuggestionGroup): boolean => group.suggestions.every((suggestion) => selection.value.has(suggestion.key));

    function toggleGroup(group: SuggestionGroup): void {
        const next = new Set(selection.value);
        const select = !allSelected(group);
        for (const suggestion of group.suggestions) {
            if (select) {
                next.add(suggestion.key);
            } else {
                next.delete(suggestion.key);
            }
        }
        selection.value = next;
    }

    async function finalHint(songIds: readonly string[]): Promise<{ title: string; id: string; masters: number } | null> {
        for (const id of songIds) {
            try {
                const song = await api.get('show-song', { id });
                if (song.finalMasterId === null && song.masters.length > 1) {
                    return { title: song.title, id, masters: song.masters.length };
                }
            } catch {
                continue;
            }
        }
        return null;
    }

    async function submit(): Promise<void> {
        const found = view.value;
        if (found === null || chosen.value === 0 || saving.value) {
            return;
        }
        saving.value = true;
        try {
            const report = await api.change('accept-link-suggestions', { items: acceptedItems(found.suggestions, selection.value) });
            rememberFreshLinks(report.linked.map((link) => link.id));
            const linked = t('suggestions.done', { n: report.linked.length }, report.linked.length);
            const hint = await finalHint(songsGainingMasters(found.suggestions, selection.value));
            dialog.state.open = false;
            if (hint === null) {
                toast.success(linked);
            } else {
                toast.success(`${linked} ${t('suggestions.chooseFinal', { song: hint.title, n: hint.masters })}`, {
                    label: t('suggestions.openSong', { song: hint.title }),
                    run: () => void router.push(`/songs/${hint.id}`),
                });
            }
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        } finally {
            saving.value = false;
        }
    }

    return { view, rootName, types, scanning, saving, selection, chosen, scan, setSelected, allSelected, toggleGroup, submit };
}
