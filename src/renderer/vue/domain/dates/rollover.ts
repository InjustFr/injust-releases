import type { DayString } from '../../../../contract/views';
import { localToday } from './days';

export const DAY_CHECK_MS = 60_000;

export function watchDayChange(onChange: (day: DayString) => void, today: () => DayString = localToday): () => void {
    let last = today();
    const timer = setInterval(() => {
        const day = today();
        if (day !== last) {
            last = day;
            onChange(day);
        }
    }, DAY_CHECK_MS);
    return () => {
        clearInterval(timer);
    };
}
