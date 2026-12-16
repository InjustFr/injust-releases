import type { FootageView } from '../../../../contract/views';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { ClipRepository } from '../../../Domain/Publishing/ClipRepository';
import { ClipPickedElsewhere } from '../../../Domain/Publishing/Exception/ClipPickedElsewhere';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { ClipLinks } from '../ClipLinks';
import { FootageViews, linkName } from '../FootageViews';
import { pickClips } from '../PickClip/PickClipHandler';
import type { ShowFootageHandler } from '../ShowFootage/ShowFootageHandler';
import type { SetPostClips } from './SetPostClips';

export class SetPostClipsHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly clips: ClipRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowFootageHandler,
    ) {}

    handle(command: SetPostClips): Promise<FootageView> {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            const footage = new FootageViews(index, index.publishing(today), today);
            ClipLinks.post(footage, command.postKey);
            const wanted = new Set<string>(command.linkIds);
            for (const linkId of command.linkIds) {
                const { link, facts } = ClipLinks.video(index, linkId);
                const other = footage.reading(facts).post;
                if (other !== null && !other.key.equals(command.postKey)) {
                    throw new ClipPickedElsewhere(linkName(link), other.day);
                }
            }
            for (const clip of this.clips.byPostKey(command.postKey)) {
                if (!wanted.has(clip.linkId())) {
                    clip.unpick(now);
                    this.clips.save(clip);
                }
            }
            pickClips(footage, index, this.clips, this.posts, command.linkIds, command.postKey, now);
        });
        return this.show.handle();
    }
}
