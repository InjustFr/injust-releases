import type { Appearance } from '../../Domain/Preferences/Appearance';

export interface AppearanceControl {
    apply(appearance: Appearance): void;
}
