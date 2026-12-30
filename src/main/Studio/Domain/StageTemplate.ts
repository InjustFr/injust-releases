import type { StageKey } from './StageKey';

export interface StageTemplate {
    keys(): StageKey[];
}
