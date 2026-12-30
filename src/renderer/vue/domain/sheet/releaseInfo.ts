import type { DayString, SongDetailView, SongMetadataView } from '../../../../contract/views';
import { formatDuration } from '../releases/durations';

export const PREVIEW_LENGTH_SECONDS = 30;
export const PREVIEW_MIN_DURATION_SECONDS = 77;
export const PREVIEW_START_MAX = 5998;

export type PreviewLimit = { kind: 'any'; max: number } | { kind: 'until'; max: number } | { kind: 'none' };

export function previewLimit(durationSeconds: number | null): PreviewLimit {
    if (durationSeconds === null) {
        return { kind: 'any', max: PREVIEW_START_MAX };
    }
    return durationSeconds < PREVIEW_MIN_DURATION_SECONDS
        ? { kind: 'none' }
        : { kind: 'until', max: durationSeconds - PREVIEW_LENGTH_SECONDS };
}

export type MetadataRequest = SongMetadataView & { songId: string };

export const metadataRequest = (song: Pick<SongDetailView, 'id' | 'metadata'>): MetadataRequest => ({ songId: song.id, ...song.metadata });

export interface InfoWords {
    t: (key: string, params?: Record<string, unknown>) => string;
    language: (code: string) => string;
    dayYear: (day: DayString) => string;
}

export function infoSummary(song: Pick<SongDetailView, 'metadata' | 'sacemDeclaredOn'>, words: InfoWords): string[] {
    const m = song.metadata;
    const key = (name: string): string => `sheet.info.summary.${name}`;
    return [
        m.versionLabel === null ? words.t(key('noVersion')) : words.t(key('version'), { v: m.versionLabel }),
        m.language === null ? words.t(key('noLanguage')) : words.t(key('language'), { language: words.language(m.language) }),
        words.t(key(m.explicit === null ? 'explicitUndecided' : m.explicit ? 'explicit' : 'notExplicit')),
        words.t(key(m.instrumental ? 'instrumental' : 'notInstrumental')),
        ...(m.previewStartSeconds === null ? [] : [words.t(key('preview'), { t: formatDuration(m.previewStartSeconds) })]),
        m.iswc === null ? words.t(key('noIswc')) : words.t(key('iswc'), { iswc: m.iswc }),
        m.publisher === null ? words.t(key('unpublished')) : words.t(key('published'), { p: m.publisher }),
        song.sacemDeclaredOn === null
            ? words.t(key('notDeclared'))
            : words.t(key('declared'), { day: words.dayYear(song.sacemDeclaredOn) }),
    ];
}
