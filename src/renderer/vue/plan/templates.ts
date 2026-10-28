import type { ReleaseType } from '../../../contract/views';

export const TEMPLATE_STEP_COUNT: Readonly<Record<ReleaseType, number>> = { single: 30, ep: 32, album: 33 };
