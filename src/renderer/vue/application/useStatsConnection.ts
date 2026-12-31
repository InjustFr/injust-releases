import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ConnectablePlatform, SignInPlatform } from '../../../contract/views';
import { signInScope } from '../domain/stats/platforms';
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

    async function signIn(platform: SignInPlatform, client: { id: string; secret: string } | null): Promise<void> {
        try {
            await api.act('start-stats-sign-in', { platform, client });
            await api.refreshAll();
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    async function cancelSignIn(platform: SignInPlatform): Promise<void> {
        try {
            await api.act('cancel-stats-sign-in', { platform });
            await api.refreshAll();
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    async function disconnect(platform: ConnectablePlatform): Promise<void> {
        const prefix = platform === 'instagram' ? null : signInScope(platform);
        const confirmed = await confirm.ask({
            title: t(`stats.connection.disconnect.${prefix === null ? 'title' : `${prefix}Title`}`),
            body: t(`stats.connection.disconnect.${prefix === null ? 'body' : `${prefix}Body`}`),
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
