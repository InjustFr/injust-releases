export const StageKey = {
    Ideation: 'ideation',
    Composition: 'composition',
    Arrangement: 'arrangement',
    VocalMelody: 'vocal_melody',
    Lyrics: 'lyrics',
    Preproduction: 'preproduction',
    GuitarTracking: 'guitar_tracking',
    DrumsProgramming: 'drums_programming',
    BassTracking: 'bass_tracking',
    VocalTracking: 'vocal_tracking',
    Editing: 'editing',
    Mixing: 'mixing',
    Mastering: 'mastering',
} as const;
export type StageKey = (typeof StageKey)[keyof typeof StageKey];

export const STAGE_KEYS: readonly StageKey[] = Object.values(StageKey);

export function isStageKey(raw: string): raw is StageKey {
    return (STAGE_KEYS as readonly string[]).includes(raw);
}
