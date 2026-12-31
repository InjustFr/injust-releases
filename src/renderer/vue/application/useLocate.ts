import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { FileLinkView, LocateView } from '../../../contract/views';
import { relinkSiblings } from '../domain/files/relinkSiblings';
import { useApi } from './useApi';
import { useToast } from './useToast';

interface LocateState {
    link: FileLinkView | null;
    visible: FileLinkView[];
}

const state = reactive<LocateState>({ link: null, visible: [] });

export function useLocate() {
    return {
        state,
        open: (link: FileLinkView, visible: readonly FileLinkView[] = []): void => {
            state.link = link;
            state.visible = visible.filter((candidate) => candidate.missing && candidate.id !== link.id);
        },
        close: (): void => {
            state.link = null;
            state.visible = [];
        },
    };
}

export function useLocateSearch() {
    const api = useApi();
    const toast = useToast();
    const locate = useLocate();
    const { t } = useI18n();

    const view = ref<LocateView | null>(null);
    const scanning = ref(false);
    const chosen = ref<string | null>(null);
    const saving = ref(false);

    async function search(current: FileLinkView | null): Promise<void> {
        view.value = null;
        chosen.value = null;
        if (current === null) {
            return;
        }
        scanning.value = true;
        try {
            const found = await api.get('locate-missing-file', { linkId: current.id });
            if (locate.state.link?.id === current.id) {
                view.value = found;
                chosen.value = found.candidates.length === 1 ? (found.candidates[0]?.path ?? null) : null;
            }
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        } finally {
            scanning.value = false;
        }
    }

    function offerSiblings(fixed: FileLinkView, path: string, visible: readonly FileLinkView[]): void {
        const siblings = relinkSiblings(fixed, path, visible);
        if (siblings.length === 0) {
            toast.success(t('files.locateDialog.fixed'));
            return;
        }
        toast.success(`${t('files.locateDialog.fixed')} ${t('files.siblings.offer', { n: siblings.length }, siblings.length)}`, {
            label: t('files.siblings.action', { n: siblings.length }, siblings.length),
            run: async () => {
                let relinked = 0;
                let missed: string | null = null;
                for (const sibling of siblings) {
                    try {
                        await api.change('relink-file', { linkId: sibling.linkId, path: sibling.path });
                        relinked += 1;
                    } catch {
                        missed ??= sibling.name;
                    }
                }
                if (missed === null) {
                    toast.success(t('files.siblings.done', { n: relinked }, relinked));
                } else {
                    toast.info(t('files.siblings.partial', { n: relinked, name: missed }));
                }
            },
        });
    }

    async function relink(path: string): Promise<void> {
        const current = locate.state.link;
        if (current === null || saving.value) {
            return;
        }
        const visible = [...locate.state.visible];
        saving.value = true;
        try {
            await api.change('relink-file', { linkId: current.id, path });
            locate.close();
            offerSiblings(current, path, visible);
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        } finally {
            saving.value = false;
        }
    }

    async function chooseYourself(): Promise<void> {
        try {
            const picked = await api.act('choose-paths', { purpose: 'relink' });
            const path = picked.paths[0];
            if (!picked.canceled && path !== undefined) {
                await relink(path);
            }
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    return { view, scanning, chosen, saving, search, relink, chooseYourself };
}
