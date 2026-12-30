import type { ClipProbeView } from '../../../../contract/views';
import { formatDuration } from '../releases/durations';

export function probeParts(probe: ClipProbeView | null): { duration: string | null; orientation: ClipProbeView['orientation'] } {
    if (probe === null) {
        return { duration: null, orientation: null };
    }
    return { duration: probe.seconds === null ? null : formatDuration(probe.seconds), orientation: probe.orientation };
}
