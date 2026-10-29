import { InvalidShoot } from './InvalidShoot';

export class EmptyShoot extends InvalidShoot {
    constructor() {
        super('shoot.empty');
    }
}
