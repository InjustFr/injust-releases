import type { ReleaseDetailView } from '../../../../contract/views';
import { OnlySinglesHaveParents } from '../../../Domain/Catalog/Exception/OnlySinglesHaveParents';
import { SingleHasNoTracks } from '../../../Domain/Catalog/Exception/SingleHasNoTracks';
import { SingleParentMustBeEpOrAlbum } from '../../../Domain/Catalog/Exception/SingleParentMustBeEpOrAlbum';
import { SongAlreadyASingle } from '../../../Domain/Catalog/Exception/SongAlreadyASingle';
import { SongNotOnRelease } from '../../../Domain/Catalog/Exception/SongNotOnRelease';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import { ReleaseTypes } from '../../../Domain/Catalog/ReleaseType';
import { SingleSchedule } from '../../../Domain/Catalog/SingleSchedule';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowReleaseHandler } from '../ShowRelease/ShowReleaseHandler';
import type { AttachSingle } from './AttachSingle';

export class AttachSingleHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: AttachSingle): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const single = this.releases.get(command.id);
            const parent = this.releases.get(command.parentId);
            if (!single.isSingle()) {
                throw new OnlySinglesHaveParents();
            }
            if (!ReleaseTypes.canHaveSingles(parent.type())) {
                throw new SingleParentMustBeEpOrAlbum(parent.title());
            }
            const songId = single.firstSongId();
            if (songId === null) {
                throw new SingleHasNoTracks(single.title());
            }
            const song = this.songs.get(songId);
            if (!parent.hasSong(songId)) {
                throw new SongNotOnRelease(song.title());
            }
            const siblings = this.releases.childrenOf(parent.id()).filter((sibling) => sibling.id() !== single.id());
            if (siblings.some((sibling) => sibling.hasSong(songId))) {
                throw new SongAlreadyASingle(song.title());
            }
            const singleDay = single.releaseOn();
            const parentDay = parent.releaseOn();
            if (singleDay !== null && parentDay !== null) {
                SingleSchedule.ensureBefore({ title: single.title(), day: singleDay }, { title: parent.title(), day: parentDay });
            }
            single.attachTo(parent, now);
            this.releases.save(single);
        });
        return this.show.handle(command.id);
    }
}
