import type { Release } from '../Catalog/Release';
import type { FileLink } from '../Library/FileLink';
import { FileType, FileTypes } from '../Library/FileType';
import { LinkTargetType } from '../Library/LinkTarget';
import type { PlanStep } from '../Planning/PlanStep';
import { StepKey } from '../Planning/Template/StepKey';
import { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import { WorkStatus } from '../Shared/WorkStatus';
import type { Clip } from './Clip';
import { FootageSource } from './FootageSource';
import type { PostKey } from './PostKey';
import type { PostKind } from './PostKind';

export const ClipSource = {
    VideoShoot: FootageSource.VideoShoot,
    PostReleaseShoot: FootageSource.PostReleaseShoot,
    Photo: FootageSource.Photo,
    Studio: FootageSource.Studio,
    Other: 'other',
} as const;
export type ClipSource = (typeof ClipSource)[keyof typeof ClipSource];

export interface ClipFacts {
    readonly linkId: Id<'FileLink'>;
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
    readonly source: ClipSource;
    readonly releaseId: Id<'Release'> | null;
    readonly stepId: Id<'PlanStep'> | null;
    readonly shootId: Id<'Shoot'> | null;
    readonly readyOn: Day;
    readonly postKey: PostKey | null;
    readonly usedOn: Day | null;
}

export interface ClipStep {
    readonly release: Release;
    readonly step: PlanStep;
}

export interface ClipWorld {
    readonly links: readonly FileLink[];
    readonly clips: ReadonlyMap<string, Clip>;
    readonly steps: ReadonlyMap<string, ClipStep>;
    readonly stages: ReadonlySet<string>;
    readonly shoots: ReadonlyMap<string, Day>;
    readonly zone: string;
}

const STEP_SOURCES: ReadonlyMap<StepKey, ClipSource> = new Map<StepKey, ClipSource>([
    [StepKey.VideoShoot, ClipSource.VideoShoot],
    [StepKey.ShotListReady, ClipSource.VideoShoot],
    [StepKey.TeasersReady, ClipSource.VideoShoot],
    [StepKey.PostReleaseShoot, ClipSource.PostReleaseShoot],
    [StepKey.SecondBatchEdited, ClipSource.PostReleaseShoot],
    [StepKey.PhotoShoot, ClipSource.Photo],
]);

const byLink = (a: ClipFacts, b: ClipFacts): number => (a.linkId < b.linkId ? -1 : a.linkId > b.linkId ? 1 : 0);

export const ClipSources = {
    ofStep(key: StepKey | null): ClipSource {
        return (key === null ? undefined : STEP_SOURCES.get(key)) ?? ClipSource.Other;
    },

    isVideo(link: FileLink): boolean {
        if (link.isDirectory()) {
            return false;
        }
        const location = link.location();
        const path = location.kind === 'absolute' ? location.absolutePath : location.relativePath;
        return FileTypes.of(path, false).type === FileType.Video;
    },

    isClipTarget(link: FileLink): boolean {
        return link.target().type !== LinkTargetType.Release;
    },

    facts(world: ClipWorld): ClipFacts[] {
        return world.links
            .flatMap((link): ClipFacts[] => {
                if (!ClipSources.isVideo(link) || !ClipSources.isClipTarget(link)) {
                    return [];
                }
                const target = link.target();
                const holder = target.type === LinkTargetType.PlanStep ? (world.steps.get(target.id) ?? null) : null;
                if (target.type === LinkTargetType.PlanStep && holder === null) {
                    return [];
                }
                if (target.type === LinkTargetType.Stage && !world.stages.has(target.id)) {
                    return [];
                }
                const shotOn = target.type === LinkTargetType.Shoot ? (world.shoots.get(target.id) ?? null) : null;
                if (target.type === LinkTargetType.Shoot && shotOn === null) {
                    return [];
                }
                const clip = world.clips.get(link.id()) ?? null;
                const added = Day.at(link.addedAt(), world.zone);
                const completedAt = holder?.step.completedAt() ?? null;
                const done = holder !== null && holder.step.status() === WorkStatus.Done && completedAt !== null;
                const doneOn = done ? Day.at(completedAt, world.zone) : shotOn;
                return [
                    {
                        linkId: link.id(),
                        songId: clip?.songId() ?? null,
                        kind: clip?.kind() ?? null,
                        source:
                            shotOn !== null
                                ? ClipSource.VideoShoot
                                : holder === null
                                  ? ClipSource.Studio
                                  : ClipSources.ofStep(holder.step.key()),
                        releaseId: holder?.release.id() ?? null,
                        stepId: holder?.step.id() ?? null,
                        shootId: shotOn === null ? null : (target.id as Id<'Shoot'>),
                        readyOn: doneOn?.isBefore(added) === true ? doneOn : added,
                        postKey: clip?.postKey() ?? null,
                        usedOn: clip?.usedOn() ?? null,
                    },
                ];
            })
            .sort(byLink);
    },
};
