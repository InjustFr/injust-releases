import { InvalidShoot } from './InvalidShoot';

export class ShootDayOutOfRange extends InvalidShoot {
    constructor() {
        super('shoot.day_out_of_range');
    }
}
