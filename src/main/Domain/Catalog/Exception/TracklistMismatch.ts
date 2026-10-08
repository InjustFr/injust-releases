import { DomainException } from '../../Shared/Exception/DomainException';

export class TracklistMismatch extends DomainException {
    constructor() {
        super('track.order_mismatch');
    }
}
