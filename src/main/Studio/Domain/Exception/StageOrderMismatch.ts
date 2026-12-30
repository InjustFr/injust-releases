import { InvalidSong } from './InvalidSong';

export class StageOrderMismatch extends InvalidSong {
    constructor() {
        super('stage.order_mismatch');
    }
}
