import { InvalidClip } from './InvalidClip';

export class NotAVideo extends InvalidClip {
    constructor(name: string) {
        super('clip.not_a_video', { name });
    }
}
