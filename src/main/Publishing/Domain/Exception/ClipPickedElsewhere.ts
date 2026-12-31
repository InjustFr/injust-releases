import type { Day } from '../../../Shared/Domain/Day';
import { InvalidClip } from './InvalidClip';

export class ClipPickedElsewhere extends InvalidClip {
    constructor(name: string, day: Day) {
        super('clip.picked_elsewhere', { name, day: day.toString() });
    }
}
