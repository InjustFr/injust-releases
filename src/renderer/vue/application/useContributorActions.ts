import { useI18n } from 'vue-i18n';
import type { ContributorRequest } from '../../../contract/channels';
import type { ContributorView } from '../../../contract/views';
import type { Capture } from '../domain/errors/Capture';
import { useApi } from './useApi';
import { useToast } from './useToast';

export function useContributorActions() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function createSelf(
        names: Pick<ContributorRequest, 'creditedName' | 'legalName'>,
        done: (id: string | null) => void,
        capture: Capture,
    ): Promise<void> {
        try {
            const view = await api.change('create-contributor', {
                ...names,
                isSelf: true,
                sacemMember: false,
                ipi: null,
                coad: null,
            });
            done(view.created);
        } catch (error) {
            if (!capture(error)) {
                fail(error);
            }
        }
    }

    async function save(
        person: ContributorView | null,
        request: ContributorRequest,
        done: (id: string | null) => void,
        capture: Capture,
    ): Promise<void> {
        try {
            if (person === null) {
                const view = await api.change('create-contributor', request);
                const created = view.contributors.find((candidate) => candidate.id === view.created);
                done(view.created);
                toast.success(t('songCredits.contributor.toast.added', { name: created?.creditedName ?? request.creditedName }));
                return;
            }
            const before: ContributorRequest & { id: string } = {
                id: person.id,
                creditedName: person.creditedName,
                legalName: person.legalName,
                isSelf: person.isSelf,
                sacemMember: person.sacemMember,
                ipi: person.ipi,
                coad: person.coad,
            };
            await api.change('edit-contributor', { id: person.id, ...request });
            done(person.id);
            toast.success(t('songCredits.contributor.toast.saved', { name: request.creditedName.trim() }), {
                label: t('common.undo'),
                run: () =>
                    api
                        .change('edit-contributor', before)
                        .then(() => undefined)
                        .catch(fail),
            });
        } catch (error) {
            if (!capture(error)) {
                fail(error);
            }
        }
    }

    return { createSelf, save };
}
