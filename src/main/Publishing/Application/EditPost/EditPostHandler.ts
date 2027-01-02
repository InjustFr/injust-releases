import type { PublishingView } from '../../../../contract/views';
import type { PostRepository } from '../../Domain/PostRepository';
import type { ShootRepository } from '../../Domain/ShootRepository';
import { newId, type Id } from '../../../Shared/Domain/Id';
import type { Instant } from '../../../Shared/Domain/Instant';
import { WorkStatuses } from '../../../Shared/Domain/WorkStatus';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { PostRows, type ResolvedPost } from '../PostRows';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { StepVideos } from '../StepVideos';
import type { EditPost } from './EditPost';

export class EditPostHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly shoots: ShootRepository,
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
            const resolved = PostRows.resolve(command.key, index.publishing(today), this.posts);
            const stepId = command.key.stepId();
            if (stepId !== null) {
                this.editStepVideo(stepId, command, resolved, now);
                this.shoots.removeUnused();
                return;
            }
            const { post, isNew } = PostRows.rowOf(resolved, () => newId<'Post'>(), now);
            let edited = post.edited(command, now, undefined, command.progress !== null);
            if (command.progress !== null) {
                edited = edited.withProgress(command.progress, now);
            }
            if (command.day !== null) {
                edited = edited.movedTo(command.day, today, now);
            }
            if (command.status !== null) {
                edited = edited.withStatus(command.status, now);
            }
            PostRows.store(this.posts, edited, isNew);
            this.shoots.removeUnused();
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
        const { post, isNew } = PostRows.rowOf(resolved, () => newId<'Post'>(), now);
        const video = {
            songId: command.songId,
            kind: command.kind,
            title: command.songId === null ? command.title : null,
            notes: null,
            ...(command.seriesId === undefined ? {} : { seriesId: command.seriesId }),
        };
        const open = planned === null ? undefined : WorkStatuses.isOpen(planned.status);
        const edited = post.edited(video, now, open, command.progress !== null);
        const restored = command.progress === null ? edited : edited.withProgress(command.progress, now);
        PostRows.store(this.posts, restored, isNew);
    }
}
