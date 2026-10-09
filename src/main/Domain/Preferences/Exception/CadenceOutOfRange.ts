import { InvalidPreferences } from './InvalidPreferences';

export class CadenceOutOfRange extends InvalidPreferences {
    constructor() {
        super('preferences.cadence_out_of_range');
    }
}
