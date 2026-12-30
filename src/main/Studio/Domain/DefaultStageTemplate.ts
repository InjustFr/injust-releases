import { StageKey } from './StageKey';
import type { StageTemplate } from './StageTemplate';

const ORDER: readonly StageKey[] = [
    StageKey.Ideation,
    StageKey.Composition,
    StageKey.Arrangement,
    StageKey.VocalMelody,
    StageKey.Lyrics,
    StageKey.Preproduction,
    StageKey.GuitarTracking,
    StageKey.DrumsProgramming,
    StageKey.BassTracking,
    StageKey.VocalTracking,
    StageKey.Editing,
    StageKey.Mixing,
    StageKey.Mastering,
];

export const DefaultStageTemplate: StageTemplate = {
    keys: () => [...ORDER],
};
