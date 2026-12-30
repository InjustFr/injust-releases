import { useI18n } from 'vue-i18n';
import { chosenAction, contextMenuRequest, type MenuEntry } from '../domain/ui/menu';
import { useApi } from './useApi';
import { setReturnFocus } from '../presentation/composables/useReturnFocus';
import { useToast } from './useToast';

export function useContextMenu() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    async function show(entries: readonly MenuEntry[], returnTo: HTMLElement | null = null): Promise<void> {
        const items = contextMenuRequest(entries);
        if (items.length === 0) {
            return;
        }
        try {
            const { chosen } = await api.act('show-context-menu', { items });
            const action = chosenAction(entries, chosen);
            if (action !== null) {
                setReturnFocus(returnTo);
                action.run();
            }
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    return {
        show,
        open: (event: MouseEvent, entries: readonly MenuEntry[]): void => {
            event.preventDefault();
            const row = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
            const focusable = row?.closest<HTMLElement>('[tabindex], a[href], button') ?? row;
            void show(entries, focusable);
        },
    };
}
