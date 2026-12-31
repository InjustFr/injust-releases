import type { LinkTarget } from '../Domain/LinkTarget';

export interface LinkTargets {
    ensureExists(target: LinkTarget): void;
}
