import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { ReleaseSummaryView } from '../../../contract/views';
import { SEPARATOR, type MenuEntry } from '../domain/ui/menu';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useReleaseDialogs } from './useReleaseDialogs';
import { useToast } from './useToast';

export function useReleaseActions() {
    const api = useApi();
    const router = useRouter();
    const { t } = useI18n();
    const toast = useToast();
    const confirm = useConfirm();
    const dialogs = useReleaseDialogs();

    async function remove(release: ReleaseSummaryView): Promise<void> {
        const single = release.type === 'single' && release.parent !== null;
        const confirmed = await confirm.ask(
            single
                ? {
                      title: t('confirm.deleteSingle.title', { title: release.title }),
                      body: t('confirm.deleteSingle.body', {
                          n: release.planCounts.total,
                          done: release.planCounts.closed,
                          parent: release.parent?.title ?? '',
                      }),
                      action: t('confirm.deleteSingle.action'),
                      danger: true,
                  }
                : {
                      title: t('confirm.deleteRelease.title', { title: release.title }),
                      body: t('confirm.deleteRelease.body'),
                      action: t('confirm.deleteRelease.action'),
                      danger: true,
                  },
        );
        if (!confirmed) {
            return;
        }
        try {
            await api.change('delete-release', { id: release.id });
            toast.success(t('release.deleted', { title: release.title }));
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    async function folderOf(release: ReleaseSummaryView): Promise<string | null> {
        try {
            const detail = await api.get('show-release', { id: release.id });
            return detail.files.find((file) => file.kind === 'folder' && !file.missing)?.id ?? null;
        } catch {
            return null;
        }
    }

    async function menu(release: ReleaseSummaryView): Promise<MenuEntry[]> {
        const folder = await folderOf(release);
        const entries: MenuEntry[] = [
            { id: 'open', label: t('common.open'), run: () => void router.push(`/releases/${release.id}`) },
            release.releaseOn === null
                ? {
                      id: 'set-release-date',
                      label: t('release.setReleaseDate'),
                      run: () => {
                          dialogs.reschedule(release);
                      },
                  }
                : {
                      id: 'change-release-date',
                      label: t('release.changeReleaseDate'),
                      run: () => {
                          dialogs.reschedule(release);
                      },
                  },
            {
                id: 'change-type',
                label: t('release.changeType'),
                run: () => {
                    dialogs.changeType(release);
                },
            },
        ];
        if (folder !== null) {
            entries.push({
                id: 'show-folder',
                label: t('release.showFolder'),
                run: () => {
                    api.act('reveal-linked-file', { linkId: folder }).catch((error: unknown) => {
                        toast.failure(error, t('common.unexpected'));
                    });
                },
            });
        }
        entries.push(SEPARATOR, {
            id: 'delete-release',
            label: t('release.delete'),
            danger: true,
            run: () => {
                void remove(release);
            },
        });
        return entries;
    }

    return { menu, remove };
}
