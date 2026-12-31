import { useI18n } from 'vue-i18n';
import type { SettingsView } from '../../../contract/views';
import { pathCrumbs } from '../domain/library/roots';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useToast } from './useToast';

const fileName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

export function useDataActions() {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function backUpNow(): Promise<void> {
        try {
            const report = await api.change('back-up-now', {});
            const folder = pathCrumbs(
                report.file.slice(0, report.file.lastIndexOf('/')),
                (await api.get('show-settings', {})).backup.displayFolder,
            );
            toast.success(t('settings.backups.done', { folder: folder.join(' › ') }));
        } catch (error) {
            fail(error);
        }
    }

    async function chooseBackupFolder(): Promise<SettingsView | null> {
        try {
            return await api.change('choose-backup-folder', {});
        } catch (error) {
            fail(error);
            return null;
        }
    }

    async function configureBackup(enabled: boolean): Promise<void> {
        try {
            if (enabled) {
                const settings = await api.get('show-settings', {});
                if (settings.backup.folder === null) {
                    await chooseBackupFolder();
                    return;
                }
            }
            await api.change('configure-backup', { enabled });
        } catch (error) {
            fail(error);
        }
    }

    async function exportData(): Promise<void> {
        try {
            const report = await api.act('export-data', {});
            if (!report.canceled) {
                toast.success(t('settings.data.exported', { n: report.rows, file: fileName(report.file) }));
            }
        } catch (error) {
            fail(error);
        }
    }

    async function restore(): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('confirm.restore.title'),
            body: t('confirm.restore.body'),
            action: t('confirm.restore.action'),
            danger: false,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.act('restore-from-export', {});
        } catch (error) {
            fail(error);
        }
    }

    function openDataFolder(): void {
        api.act('open-data-folder', {}).catch(fail);
    }

    return { openDataFolder, backUpNow, chooseBackupFolder, configureBackup, exportData, restore };
}
