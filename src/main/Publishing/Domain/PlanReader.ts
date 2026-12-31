import type { Release } from '../../Catalog/Domain/Release';
import type { Id } from '../../Shared/Domain/Id';
import { WorkStatuses } from '../../Shared/Domain/WorkStatus';
import { Episodes } from './Episodes';
import type { ClipFacts } from './ClipSources';
import { FootageStock } from './FootageStock';
import { PlanFacts, type PlanInput } from './PlanFacts';
import type { PlannedPost } from './PlannedPost';
import type { Post } from './Post';
import { PostKey } from './PostKey';
import { PostOrigin } from './PostOrigin';
import { PublishingPlan } from './PublishingPlan';
import { ReleaseWeek } from './ReleaseWeek';
import type { StepPost } from './StepPosts';
import { VideoProgress } from './VideoProgress';

type Draft = Omit<PlannedPost, 'clipIds' | 'stockLeft' | 'episode'>;

const RANK: Readonly<Record<PostOrigin, number>> = {
    [PostOrigin.Week]: 0,
    [PostOrigin.Step]: 1,
    [PostOrigin.Episode]: 2,
    [PostOrigin.Rhythm]: 3,
    [PostOrigin.Added]: 4,
};

const byDay = (a: Draft, b: Draft): number => b.day.daysUntil(a.day) || RANK[a.origin] - RANK[b.origin];

export const PlanReader = {
    read(input: PlanInput): PublishingPlan {
        const world = PlanFacts.of(input);
        const { facts } = world;
        const releaseById = new Map<string, Release>(input.releases.map((release) => [release.id(), release]));
        const moments = new Map(world.weekPosts.map((post) => [post.key.toString(), post.moment]));
        const stepRecords = new Map<string, Post>();
        const rows: Draft[] = [];
        for (const record of input.records) {
            const slot = record.slot();
            if (slot?.isStep() === true) {
                stepRecords.set(slot.toString(), record);
                continue;
            }
            const releaseId = slot?.releaseId() ?? null;
            rows.push({
                key: record.key(),
                origin: slot === null ? PostOrigin.Added : slot.origin,
                day: record.day(),
                moment: moments.get(record.key().toString()) ?? null,
                songId: record.songId(),
                kind: record.kind(),
                title: record.title(),
                notes: record.notes(),
                release: releaseId === null ? null : (releaseById.get(releaseId) ?? null),
                step: null,
                status: record.status(),
                completedAt: WorkStatuses.isClosed(record.status()) ? record.completedAt() : null,
                progress: record.progress(),
                record,
                inReleaseWeekOf: null,
                seriesId: record.seriesId(),
            });
        }
        const steps = world.stepPosts.map((stepPost): Draft => {
            const { step, release } = stepPost;
            const key = PostKey.step(step.id());
            const record = stepRecords.get(key.toString()) ?? null;
            return {
                key,
                origin: PostOrigin.Step,
                day: stepPost.day,
                moment: null,
                songId: record === null ? facts.focusOf(release) : record.songId(),
                kind: record?.kind() ?? stepPost.kind,
                title: step.title(),
                notes: step.notes(),
                release,
                step,
                status: step.status(),
                completedAt: step.completedAt(),
                progress: record?.progress() ?? VideoProgress.Unshot,
                record,
                inReleaseWeekOf: inReleaseWeekOf(stepPost, facts.weekReleases, input),
                seriesId: record?.seriesId() ?? null,
            };
        });
        const known = new Set([...rows, ...steps].map((draft) => draft.key.toString()));
        const picked = (clip: ClipFacts): boolean => clip.postKey !== null && known.has(clip.postKey.toString());
        const picks = new Map<string, Id<'FileLink'>[]>();
        for (const clip of input.clips) {
            if (clip.postKey !== null && picked(clip)) {
                picks.set(clip.postKey.toString(), [...(picks.get(clip.postKey.toString()) ?? []), clip.linkId]);
            }
        }
        const stock = FootageStock.of(input.clips, picked);
        const posts = [...rows, ...steps].sort(byDay).map((draft): PlannedPost => {
            const clipIds = picks.get(draft.key.toString()) ?? [];
            const { songId } = draft;
            const stockLeft = songId !== null && stock.governs(songId, draft.day) ? Math.max(0, stock.left(songId, draft.day)) : null;
            if (songId !== null) {
                stock.record(draft.day, songId, clipIds.length > 0);
            }
            const progress = draft.progress === VideoProgress.Unshot && clipIds.length > 0 ? VideoProgress.Shot : draft.progress;
            return { ...draft, clipIds, stockLeft, progress, episode: null };
        });
        return new PublishingPlan(
            Episodes.numbered(posts, new Set(input.series.filter((one) => one.hasSeveralVideos()).map((one) => one.id()))),
            facts,
        );
    },
};

function inReleaseWeekOf(post: StepPost, weekReleases: readonly Release[], input: PlanInput): Release | null {
    return (
        weekReleases.find((other) => other.id() !== post.release.id() && ReleaseWeek.hasPostsOn(other, post.day, input.settings)) ?? null
    );
}
