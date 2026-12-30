import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ReleaseDetailView, ReleaseRefView } from '../../../contract/views';
import { useApi } from './useApi';
import { useToast } from './useToast';

export function useCelebration(celebration: () => ReleaseRefView | null) {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();
    const release = ref<ReleaseDetailView | null>(null);
    const acknowledged = ref<string | null>(null);

    watch(
        () => celebration()?.id ?? null,
        async (id) => {
            release.value = null;
            if (id === null) {
                return;
            }
            try {
                const shown = await api.get('show-release', { id });
                if (celebration()?.id === id) {
                    release.value = shown;
                }
            } catch (error) {
                toast.failure(error, t('common.unexpected'));
            }
        },
        { immediate: true },
    );

    async function acknowledge(): Promise<void> {
        const id = celebration()?.id ?? null;
        if (id === null || acknowledged.value === id) {
            return;
        }
        acknowledged.value = id;
        try {
            await api.change('acknowledge-release-day', { id });
        } catch (error) {
            acknowledged.value = null;
            toast.failure(error, t('common.unexpected'));
        }
    }

    return { release, acknowledged, acknowledge };
}
