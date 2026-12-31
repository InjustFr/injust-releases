import type { Appearance } from '../../../Preferences/Domain/Appearance';

export interface AppearanceControl {
    apply(appearance: Appearance): void;
}
