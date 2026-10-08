import { useI18n } from 'vue-i18n';
import type { LinkTargetType } from '../../../contract/views';
import { useApi } from './useApi';
import { useToast } from './useToast';

export function useLinkFiles() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    return async (target: { type: LinkTargetType; id: string }, name: string): Promise<void> => {
        try {
            const chosen = await api.act('choose-paths', { purpose: 'link-files' });
            if (chosen.canceled || chosen.paths.length === 0) {
                return;
            }
            const report = await api.change('link-files', { target, paths: chosen.paths, kind: null });
            const skipped = report.skipped[0];
            const skippedName = skipped === undefined ? '' : skipped.path.slice(skipped.path.lastIndexOf('/') + 1);
            if (report.linked.length === 0 && skipped !== undefined) {
                toast.info(t('files.linkedNone', { name: skippedName }));
            } else if (skipped !== undefined) {
                toast.success(t('files.linkedSkipped', { n: report.linked.length, name: skippedName }));
            } else {
                toast.success(t('files.linked', { n: report.linked.length, target: name }, report.linked.length));
            }
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    };
}
