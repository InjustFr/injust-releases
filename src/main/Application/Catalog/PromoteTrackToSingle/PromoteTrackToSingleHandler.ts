import type { CreatedView } from '../../../../contract/views';
import { SingleParentMustBeEpOrAlbum } from '../../../Domain/Catalog/Exception/SingleParentMustBeEpOrAlbum';
import { SongAlreadyASingle } from '../../../Domain/Catalog/Exception/SongAlreadyASingle';
import { SongNotOnRelease } from '../../../Domain/Catalog/Exception/SongNotOnRelease';
import { Release } from '../../../Domain/Catalog/Release';
import { ReleaseLaunch } from '../../../Domain/Catalog/ReleaseLaunch';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import { ReleaseType, ReleaseTypes } from '../../../Domain/Catalog/ReleaseType';
import { SingleSchedule } from '../../../Domain/Catalog/SingleSchedule';
import type { PlanRepository } from '../../../Domain/Planning/PlanRepository';
import { PlanTemplates } from '../../../Domain/Planning/Template/PlanTemplates';
import { newId } from '../../../Domain/Shared/Id';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { PromoteTrackToSingle } from './PromoteTrackToSingle';

export class PromoteTrackToSingleHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: PromoteTrackToSingle): CreatedView {
        const today = this.today.date();
        const now = this.today.now();
        return this.transaction.run(() => {
            const parent = this.releases.get(command.releaseId);
            const song = this.songs.get(command.songId);
            if (!ReleaseTypes.canHaveSingles(parent.type())) {
                throw new SingleParentMustBeEpOrAlbum(parent.title());
            }
            if (!parent.hasSong(song.id())) {
                throw new SongNotOnRelease(song.title());
            }
            const singles = this.releases.childrenOf(parent.id());
            if (singles.some((single) => single.hasSong(song.id()))) {
                throw new SongAlreadyASingle(song.title());
            }
            const day = command.releaseOn ?? SingleSchedule.defaultDate(parent, this.plans.of(parent.id()), singles, today)?.day ?? null;
            const parentDay = parent.releaseOn();
            if (day !== null && parentDay !== null) {
                SingleSchedule.ensureBefore({ title: song.title(), day }, { title: parent.title(), day: parentDay });
            }
            const single = Release.create(newId<'Release'>(), song.title(), ReleaseType.Single, day, parent.tone(), now);
            single.attachTo(parent, now);
            single.addTrack(song, now);
            const plan = ReleaseLaunch.start(single, PlanTemplates.for(ReleaseType.Single), today, now);
            if (song.isShelved()) {
                song.unshelve(now);
                this.songs.save(song);
            }
            this.releases.add(single);
            this.plans.save(plan);
            return { id: single.id() };
        });
    }
}
