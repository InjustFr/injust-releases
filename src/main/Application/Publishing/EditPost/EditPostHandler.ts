import type { PublishingView } from '../../../../contract/views';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import { newId, type Id } from '../../../Domain/Shared/Id';
import type { Instant } from '../../../Domain/Shared/Instant';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { PostRecords, type ResolvedPost } from '../PostRecords';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { StepVideos } from '../StepVideos';
import type { EditPost } from './EditPost';

export class EditPostHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
        private readonly steps: StepVideos,
    ) {}

    handle(command: EditPost): PublishingView {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            if (command.songId !== null) {
                index.song(command.songId);
            }
            if (command.seriesId !== undefined && command.seriesId !== null) {
                index.oneSeries(command.seriesId);
            }
            const resolved = PostRecords.resolve(command.key, index.publishing(today), this.posts);
            const stepId = command.key.stepId();
            if (stepId !== null) {
                this.editStepVideo(stepId, command, resolved, now);
                return;
            }
            const { post, isNew } = PostRecords.recordOf(resolved, () => newId<'Post'>(), now);
            let edited = post.edited(command, now);
            if (command.progress !== null) {
                edited = edited.withProgress(command.progress, now);
            }
            if (command.day !== null) {
                edited = edited.movedTo(command.day, resolved.slotDay, today, now);
            }
            if (command.status !== null) {
                edited = PostRecords.settled(edited.withStatus(command.status, now), resolved.slotDay);
            }
            PostRecords.store(this.posts, edited, isNew);
        });
        return this.show.handle();
    }

    private editStepVideo(stepId: Id<'PlanStep'>, command: EditPost, resolved: ResolvedPost, now: Instant): void {
        const { planned } = resolved;
        this.steps.change(
            stepId,
            planned?.day ?? null,
            { text: { title: command.title, notes: command.notes }, day: command.day, status: command.status },
            now,
        );
        if (
            resolved.record === null &&
            planned?.songId === command.songId &&
            planned.kind === command.kind &&
            (command.seriesId === undefined || command.seriesId === planned.seriesId)
        ) {
            return;
        }
        const { post, isNew } = PostRecords.recordOf(resolved, () => newId<'Post'>(), now);
        const video = {
            songId: command.songId,
            kind: command.kind,
            title: command.songId === null ? command.title : null,
            notes: null,
            ...(command.seriesId === undefined ? {} : { seriesId: command.seriesId }),
        };
        const edited = post.edited(video, now);
        const restored = command.progress === null ? edited : edited.withProgress(command.progress, now);
        PostRecords.store(this.posts, PostRecords.settled(restored, resolved.slotDay), isNew);
    }
}
