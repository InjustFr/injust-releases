import type { CreatedView } from '../../../../contract/views';
import { Release } from '../../../Catalog/Domain/Release';
import { ReleaseLaunch } from '../../Domain/ReleaseLaunch';
import type { ReleaseRepository } from '../../../Catalog/Domain/ReleaseRepository';
import { ReleaseType } from '../../../Catalog/Domain/ReleaseType';
import { SingleSchedule } from '../../../Catalog/Domain/SingleSchedule';
import type { PlanRepository } from '../../Domain/PlanRepository';
import { PlanTemplates } from '../../Domain/Template/PlanTemplates';
import { newId } from '../../../Shared/Domain/Id';
import type { SongRepository } from '../../../Studio/Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SingleFamilies } from '../../../Catalog/Application/SingleFamilies';
import type { PromoteTrackToSingle } from './PromoteTrackToSingle';

export class PromoteTrackToSingleHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
        private readonly plans: PlanRepository,
        private readonly families: SingleFamilies,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: PromoteTrackToSingle): CreatedView {
        const today = this.today.date();
        const now = this.today.now();
        return this.transaction.run(() => {
            const parent = this.releases.get(command.releaseId);
            const song = this.songs.get(command.songId);
            const singles = this.releases.childrenOf(parent.id());
            const day = command.releaseOn ?? SingleSchedule.defaultDate(parent, this.plans.of(parent.id()), singles, today)?.day ?? null;
            const single = Release.create(newId<'Release'>(), song.title(), ReleaseType.Single, day, parent.tone(), now);
            single.addTrack(song, now);
            this.families.attach(single, parent, now);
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
