import type { PostKind, PromotionPhase } from '../../../../contract/views';
import { PHASE_KINDS, POST_KINDS } from './postKinds';

export type KindGroupKey = 'usual' | 'other' | 'byHand';

export interface KindGroup {
    key: KindGroupKey;
    kinds: PostKind[];
}

export function kindGroups(phase: PromotionPhase | null): KindGroup[] {
    const usual = phase === null ? [] : [...PHASE_KINDS[phase]];
    const byHand = POST_KINDS.filter((row) => row.byHand).map((row) => row.key);
    const other = POST_KINDS.filter((row) => !row.byHand && !usual.includes(row.key)).map((row) => row.key);
    return [
        { key: 'usual' as const, kinds: usual },
        { key: 'other' as const, kinds: other },
        { key: 'byHand' as const, kinds: byHand },
    ].filter((group) => group.kinds.length > 0);
}

export const kindNameKey = (kind: PostKind | null): string => (kind === null ? 'publishing.video' : `postKinds.${kind}.name`);
