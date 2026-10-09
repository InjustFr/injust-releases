import type { Day } from '../../Shared/Day';
import { InvalidClip } from './InvalidClip';

export class ClipAlreadyUsed extends InvalidClip {
    constructor(day: Day) {
        super('clip.used', { day: day.toString() });
    }
}
