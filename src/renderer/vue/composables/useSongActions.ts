import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { SongRefView } from '../../../contract/views';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useToast } from './useToast';

export function useSongActions() {
    const api = useApi();
    const router = useRouter();
    const toast = useToast();
    const confirm = useConfirm();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function shelve(song: SongRefView): Promise<void> {
        try {
            await api.change('shelve-song', { id: song.id });
            toast.success(t('song.shelvedToast', { title: song.title }), {
                label: t('common.undo'),
                run: () => unshelve(song, false),
            });
        } catch (error) {
            fail(error);
        }
    }

    async function unshelve(song: SongRefView, announce = true): Promise<void> {
        try {
            await api.change('unshelve-song', { id: song.id });
            if (announce) {
                toast.success(t('song.unshelvedToast', { title: song.title }));
            }
        } catch (error) {
            fail(error);
        }
    }

    async function remove(song: SongRefView, leave: boolean): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('confirm.deleteSong.title', { title: song.title }),
            body: t('confirm.deleteSong.body'),
            action: t('confirm.deleteSong.action'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            if (leave) {
                await router.replace('/songs');
            }
            await api.change('delete-song', { id: song.id });
            toast.success(t('song.actions.deleted', { title: song.title }));
        } catch (error) {
            fail(error);
        }
    }

    async function complete(song: SongRefView): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('confirm.completeStages.title', { title: song.title }),
            body: t('confirm.completeStages.body'),
            action: t('confirm.completeStages.action'),
            danger: false,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('complete-song-stages', { songId: song.id });
            toast.success(t('song.stagesCompleted', { title: song.title }));
        } catch (error) {
            fail(error);
        }
    }

    async function showFolder(linkId: string): Promise<void> {
        try {
            await api.act('reveal-linked-file', { linkId });
        } catch (error) {
            fail(error);
        }
    }

    return { shelve, unshelve, remove, complete, showFolder, fail };
}
