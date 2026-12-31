import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ConnectablePlatform } from '../../../contract/views';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useToast } from './useToast';
import { useWhen } from './useWhen';

export function useStatsConnection() {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const { t } = useI18n();
    const { when } = useWhen();
    const connecting = ref(false);
    const failure = ref<string | null>(null);

    async function connect(token: string): Promise<boolean> {
        if (connecting.value) {
            return false;
        }
        connecting.value = true;
        failure.value = null;
        try {
            await api.act('connect-stats', { token });
            await api.refreshAll();
            return true;
        } catch (error) {
            failure.value = error instanceof Error ? error.message : t('common.unexpected');
            return false;
        } finally {
            connecting.value = false;
        }
    }

    async function update(): Promise<void> {
        try {
            await api.act('update-stats', {});
            await api.refreshAll();
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    async function signIn(client: { id: string; secret: string } | null): Promise<void> {
        try {
            await api.act('start-stats-sign-in', { client });
            await api.refreshAll();
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    async function cancelSignIn(): Promise<void> {
        try {
            await api.act('cancel-stats-sign-in', {});
            await api.refreshAll();
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    async function disconnect(platform: ConnectablePlatform): Promise<void> {
        const youtube = platform === 'youtube_shorts';
        const confirmed = await confirm.ask({
            title: t(youtube ? 'stats.connection.disconnect.youtubeTitle' : 'stats.connection.disconnect.title'),
            body: t(youtube ? 'stats.connection.disconnect.youtubeBody' : 'stats.connection.disconnect.body'),
            action: t('stats.connection.disconnect.confirm'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('disconnect-stats', { platform });
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    return { connecting, failure, when, connect, update, signIn, cancelSignIn, disconnect };
}
