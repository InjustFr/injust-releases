import { DomainException } from '../../Shared/Exception/DomainException';

export class FinalMasterNotOfSong extends DomainException {
    constructor() {
        super('song.final_master_not_linked');
    }
}
