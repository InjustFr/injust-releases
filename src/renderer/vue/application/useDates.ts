import { onBeforeUnmount } from 'vue';
import { watchDayChange } from '../domain/dates/rollover';
import { useApi } from './useApi';

export function useDates(): void {
    const api = useApi();
    const stop = watchDayChange(() => {
        void api.refreshAll();
    });
    onBeforeUnmount(stop);
}
