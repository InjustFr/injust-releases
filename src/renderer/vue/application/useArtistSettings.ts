import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RequestOf } from '../../../contract/channels';
import type { ContributorsView, ContributorView, SettingsView } from '../../../contract/views';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import type { Capture } from './useSubmit';
import { useToast } from './useToast';

export function useArtistSettings() {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const { t } = useI18n();

    const people = ref<ContributorsView | null>(null);
    void api.load('list-contributors', {}, people).catch(() => undefined);

    async function saveIdentity(before: SettingsView['artist'], next: RequestOf<'edit-artist-identity'>, capture: Capture): Promise<void> {
        try {
            await api.change('edit-artist-identity', next);
            toast.success(t('sheet.toast.artist'), {
                label: t('common.undo'),
                run: () =>
                    api
                        .change('edit-artist-identity', { artistName: before.artistName, labelName: before.labelName })
                        .then(() => undefined)
                        .catch((error: unknown) => {
                            toast.failure(error, t('common.unexpected'));
                        }),
            });
        } catch (error) {
            if (!capture(error)) {
                toast.failure(error, t('common.unexpected'));
            }
        }
    }

    async function remove(person: ContributorView): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('songCredits.confirm.delete.title', { name: person.creditedName }),
            body: t('songCredits.confirm.delete.body', { name: person.creditedName }),
            action: t('songCredits.confirm.delete.confirm'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('delete-contributor', { id: person.id });
            toast.success(t('songCredits.contributor.toast.deleted', { name: person.creditedName }), {
                label: t('common.undo'),
                run: () =>
                    api
                        .change('create-contributor', {
                            id: person.id,
                            creditedName: person.creditedName,
                            legalName: person.legalName,
                            isSelf: person.isSelf,
                            sacemMember: person.sacemMember,
                            ipi: person.ipi,
                            coad: person.coad,
                        })
                        .then(() => undefined)
                        .catch((error: unknown) => {
                            toast.failure(error, t('common.unexpected'));
                        }),
            });
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    return { people, saveIdentity, remove };
}
