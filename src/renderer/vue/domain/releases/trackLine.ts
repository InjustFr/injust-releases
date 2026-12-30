import type { DayString, TrackView, WarningView } from '../../../../contract/views';
import { daysBetween } from '../dates/days';

export interface TrackLine {
    final: { version: number | null } | null;
    stage: { key: string | null; title: string | null } | null;
    needed: { day: DayString; late: number | null } | null;
    single: { day: DayString | null } | null;
    flag: 'noFinal' | 'finalMissing' | null;
}

export function trackLine(track: TrackView, warnings: readonly WarningView[], today: DayString): TrackLine {
    const { song, finalMaster } = track;
    const finished = song.state === 'finished';
    const final = finished && finalMaster !== null && !finalMaster.missing ? { version: finalMaster.version } : null;
    const current = final === null ? song.currentStage : null;
    const needed =
        final === null && song.neededBy !== null
            ? {
                  day: song.neededBy.day,
                  late: song.neededBy.overdue ? Math.max(1, daysBetween(song.neededBy.day, today)) : null,
              }
            : null;
    const unlinked = warnings.some((warning) => warning.code === 'final_master_missing' && warning.params['songId'] === song.id);
    const flag = finalMaster?.missing === true ? 'finalMissing' : unlinked && finalMaster === null ? 'noFinal' : null;
    return {
        final,
        stage: current === null ? null : { key: current.key, title: current.title },
        needed,
        single: track.single === null ? null : { day: track.single.releaseOn },
        flag,
    };
}
