import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { localToday } from '../domain/dates/days';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useDayFormat } from './useDayFormat';
import { useSession } from './useSession';
import { useToast } from './useToast';
import { useToday } from './useToday';

export function useStatsConnection() {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const session = useSession();
    const format = useDayFormat();
    const today = useToday();
    const { t } = useI18n();
    const connecting = ref(false);
    const failure = ref<string | null>(null);

    const timeFormat = computed(
        () => new Intl.DateTimeFormat(session.value?.language === 'fr' ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit' }),
    );

    function when(instant: string): string {
        const day = localToday(new Date(instant));
        const time = timeFormat.value.format(new Date(instant));
        return day === today.value
            ? t('settings.when.today', { time })
            : t('settings.when.on', { day: format.value.day(day, today.value), time });
    }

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

    async function disconnect(): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('stats.connection.disconnect.title'),
            body: t('stats.connection.disconnect.body'),
            action: t('stats.connection.disconnect.confirm'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('disconnect-stats', {});
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    return { connecting, failure, when, connect, update, disconnect };
}
