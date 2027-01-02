import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { RequestOf } from '../../../contract/channels';
import type { DayString, ReleaseDetailView, ReleaseSummaryView, ReleasesView, ReleaseType, SongsView } from '../../../contract/views';
import { SEPARATOR, type MenuEntry } from '../domain/ui/menu';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useDayFormat } from './useDayFormat';
import { useReleaseDialogs, type ReleaseTarget } from './useReleaseDialogs';
import { useSubmit, type Capture } from './useSubmit';
import { useToast } from './useToast';

export function useReleaseList() {
    const api = useApi();
    const { fail } = useSubmit();
    const view = ref<ReleasesView | null>(null);
    const songs = ref<SongsView | null>(null);

    void api.load('list-releases', {}, view, fail).catch(() => undefined);
    void api.load('list-songs', {}, songs).catch(() => undefined);

    return { view, songs };
}

export function useReleaseActions() {
    const api = useApi();
    const router = useRouter();
    const { t } = useI18n();
    const toast = useToast();
    const confirm = useConfirm();
    const dialogs = useReleaseDialogs();
    const format = useDayFormat();
    const { fail, submit } = useSubmit();

    async function detailOf(id: string): Promise<ReleaseDetailView | null> {
        try {
            return await api.get('show-release', { id });
        } catch {
            return null;
        }
    }

    async function create(values: RequestOf<'create-release'>, capture: Capture): Promise<string | null> {
        let id: string | null = null;
        await submit(capture, async () => {
            id = (await api.change('create-release', values)).id;
            toast.success(t('release.new.created', { title: values.title.trim() }));
        });
        return id;
    }

    async function makeSingle(values: RequestOf<'make-single-from-song'>, capture: Capture): Promise<string | null> {
        let id: string | null = null;
        await submit(capture, async () => {
            id = (await api.change('make-single-from-song', values)).id;
            toast.success(t('release.new.created', { title: values.title.trim() }));
        });
        return id;
    }

    const edit = (change: RequestOf<'edit-release'>, capture: Capture): Promise<boolean> =>
        submit(capture, async () => {
            const updated = await api.change('edit-release', change);
            toast.success(t('release.edit.saved', { title: updated.title }));
        });

    async function saveNotes(release: ReleaseDetailView, notes: string | null): Promise<boolean> {
        try {
            const { id, title, upc, tone } = release;
            await api.change('edit-release', { id, title, upc, notes, tone });
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    const reschedule = (release: ReleaseTarget, day: DayString | null, shiftSingles: boolean, capture: Capture): Promise<boolean> =>
        submit(capture, async () => {
            const updated = await api.change('reschedule-release', { id: release.id, releaseOn: day, shiftSingles });
            if (day === null) {
                toast.success(t('release.date.removed'));
            } else if (release.releaseOn === null) {
                toast.success(t('release.date.set', { dayYear: format.value.dayYear(day), n: updated.plan.steps.length }));
            } else {
                toast.success(t('release.date.moved', { dayYear: format.value.dayYear(day) }));
            }
        });

    function moveTo(id: string, day: DayString): void {
        api.change('reschedule-release', { id, releaseOn: day, shiftSingles: false }).then(() => {
            toast.success(t('release.date.moved', { dayYear: format.value.dayYear(day) }));
        }, fail);
    }

    const changeType = (id: string, type: ReleaseType, capture: Capture): Promise<boolean> =>
        submit(capture, async () => {
            await api.change('change-release-type', { id, type });
            toast.success(t('release.type.changed', { type: t(`releases.noun.${type}`) }));
        });

    function showFolder(linkId: string): void {
        api.act('reveal-linked-file', { linkId }).catch(fail);
    }

    async function openFile(linkId: string): Promise<boolean> {
        try {
            await api.act('open-linked-file', { linkId });
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function remove(release: ReleaseSummaryView, leave: boolean): Promise<void> {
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
            if (leave) {
                await router.replace('/releases');
            }
            await api.change('delete-release', { id: release.id });
            toast.success(t('release.deleted', { title: release.title }));
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    async function folderOf(release: ReleaseSummaryView): Promise<string | null> {
        const detail = await detailOf(release.id);
        return detail?.files.find((file) => file.kind === 'folder' && !file.missing)?.id ?? null;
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
                    showFolder(folder);
                },
            });
        }
        entries.push(SEPARATOR, {
            id: 'delete-release',
            label: t('release.delete'),
            danger: true,
            run: () => {
                void remove(release, false);
            },
        });
        return entries;
    }

    return { menu, remove, detailOf, create, makeSingle, edit, saveNotes, reschedule, moveTo, changeType, showFolder, openFile };
}
