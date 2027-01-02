import type { CreatedView } from '../../../../contract/views';
import { SongOnASingle } from '../../../Catalog/Domain/Exception/SongOnASingle';
import { Release } from '../../../Catalog/Domain/Release';
import type { ReleaseRepository } from '../../../Catalog/Domain/ReleaseRepository';
import { ReleaseTones } from '../../../Catalog/Domain/ReleaseTone';
import { ReleaseType } from '../../../Catalog/Domain/ReleaseType';
import type { PlanRepository } from '../../Domain/PlanRepository';
import { ReleaseLaunch } from '../../Domain/ReleaseLaunch';
import { PlanTemplates } from '../../Domain/Template/PlanTemplates';
import { newId } from '../../../Shared/Domain/Id';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SongRepository } from '../../../Studio/Domain/SongRepository';
import type { MakeSingleFromSong } from './MakeSingleFromSong';

export class MakeSingleFromSongHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly songs: SongRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: MakeSingleFromSong): CreatedView {
        const now = this.today.now();
        return this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            if (this.releases.containing(song.id()).some((release) => release.type() === ReleaseType.Single)) {
                throw new SongOnASingle(song.title());
            }
            const tone = ReleaseTones.next(this.releases.count());
            const single = Release.create(newId<'Release'>(), command.title, ReleaseType.Single, command.releaseOn, tone, now);
            single.addTrack(song, now);
            const plan = ReleaseLaunch.start(single, PlanTemplates.for(ReleaseType.Single), this.today.date(), now);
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
