import type { Day } from '../../../Shared/Domain/Day';
import { InvalidClip } from './InvalidClip';

export class ClipAlreadyUsed extends InvalidClip {
    constructor(day: Day) {
        super('clip.used', { day: day.toString() });
    }
}
