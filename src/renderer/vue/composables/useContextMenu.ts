import { useI18n } from 'vue-i18n';
import { chosenAction, contextMenuRequest, type MenuEntry } from '../ui/menu';
import { useApi } from './useApi';
import { useToast } from './useToast';

export function useContextMenu() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    async function show(entries: readonly MenuEntry[]): Promise<void> {
        const items = contextMenuRequest(entries);
        if (items.length === 0) {
            return;
        }
        try {
            const { chosen } = await api.act('show-context-menu', { items });
            chosenAction(entries, chosen)?.run();
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    return {
        show,
        open: (event: MouseEvent, entries: readonly MenuEntry[]): void => {
            event.preventDefault();
            void show(entries);
        },
    };
}
