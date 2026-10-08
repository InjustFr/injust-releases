import { InvalidRelease } from './InvalidRelease';

export class TracklistMismatch extends InvalidRelease {
    constructor() {
        super('track.order_mismatch');
    }
}
