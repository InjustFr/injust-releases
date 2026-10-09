import { InvalidClip } from './InvalidClip';

export class ClipDayOutOfRange extends InvalidClip {
    constructor() {
        super('clip.day_out_of_range');
    }
}
