import type { FootageView } from '../../../../contract/views';
import type { PostRepository } from '../../Domain/PostRepository';
import type { ClipRepository } from '../../Domain/ClipRepository';
import { ClipState } from '../../Domain/ClipState';
import { ClipAlreadyUsed } from '../../Domain/Exception/ClipAlreadyUsed';
import type { PostKey } from '../../Domain/PostKey';
import type { Id } from '../../../Shared/Domain/Id';
import type { Instant } from '../../../Shared/Domain/Instant';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { ClipLinks } from '../ClipLinks';
import { FootageViews } from '../FootageViews';
import type { ShowFootageHandler } from '../ShowFootage/ShowFootageHandler';
import type { PickClip } from './PickClip';

export function pickClips(
    footage: FootageViews,
    index: CatalogIndex,
    clips: ClipRepository,
    posts: PostRepository,
    linkIds: readonly Id<'FileLink'>[],
    key: PostKey,
    now: Instant,
): void {
    for (const linkId of linkIds) {
        const { facts } = ClipLinks.video(index, linkId);
        const reading = footage.reading(facts);
        if (reading.state === ClipState.Used && reading.usedOn !== null && reading.post?.key.equals(key) !== true) {
            throw new ClipAlreadyUsed(reading.usedOn);
        }
        const clip = clips.of(linkId, now);
        clip.pickFor(key, now);
        clips.save(clip);
    }
    const row = key.isSlot() ? posts.bySlot(key) : null;
    if (row !== null) {
        posts.save(row.kept(now));
    }
}

export class PickClipHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly clips: ClipRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowFootageHandler,
    ) {}

    handle(command: PickClip): Promise<FootageView> {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            const footage = new FootageViews(index, index.publishing(today), today);
            ClipLinks.video(index, command.linkId);
            ClipLinks.post(footage, command.postKey);
            pickClips(footage, index, this.clips, this.posts, [command.linkId], command.postKey, now);
        });
        return this.show.handle();
    }
}
