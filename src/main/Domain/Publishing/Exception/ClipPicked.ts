import type { Day } from '../../Shared/Day';
import { InvalidClip } from './InvalidClip';

export class ClipPicked extends InvalidClip {
    constructor(day: Day) {
        super('clip.picked', { day: day.toString() });
    }
}
