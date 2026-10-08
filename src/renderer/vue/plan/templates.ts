import type { ReleaseType } from '../../../contract/views';

export const TEMPLATE_STEP_COUNT: Readonly<Record<ReleaseType, number>> = { single: 25, ep: 28, album: 29 };
