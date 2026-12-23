import type {
    BatchShootView,
    ClipCountView,
    ClipNote,
    ClipProbeView,
    ClipRefView,
    ClipView,
    FootageShootView,
    FootageStockView,
    FootageView,
    SongRefView,
} from '../../../contract/views';
import type { Release } from '../../Domain/Catalog/Release';
import type { FileLink } from '../../Domain/Library/FileLink';
import { FileKind } from '../../Domain/Library/FileKind';
import { LibraryPath } from '../../Domain/Library/LibraryPath';
import { LinkTargetType, type LinkTarget } from '../../Domain/Library/LinkTarget';
import type { PlanStep } from '../../Domain/Planning/PlanStep';
import { ClipSource, ClipSources, type ClipFacts } from '../../Domain/Publishing/ClipSources';
import { ClipState, ClipStates, type ClipReading, type PickedPost } from '../../Domain/Publishing/ClipState';
import type { PlannedPost } from '../../Domain/Publishing/PlannedPost';
import type { PostKey } from '../../Domain/Publishing/PostKey';
import { POST_KINDS, type PostKind } from '../../Domain/Publishing/PostKind';
import type { PublishingPlan } from '../../Domain/Publishing/PublishingPlan';
import { VideoProgress } from '../../Domain/Publishing/VideoProgress';
import { StepPosts } from '../../Domain/Publishing/StepPosts';
import { Day } from '../../Domain/Shared/Day';
import type { Id } from '../../Domain/Shared/Id';
import { WorkStatus, WorkStatuses } from '../../Domain/Shared/WorkStatus';
import type { Song } from '../../Domain/Studio/Song';
import type { CatalogIndex } from '../Catalog/CatalogIndex';
import { releaseRef } from '../Catalog/ReleaseRef';
import type { VideoHeader } from '../Library/VideoHeaders';
import { FileLinkViews } from '../Library/FileLinkViews';
import { LinkReader, type LinkReadings } from '../Library/LinkReader';

const songRef = (song: Song): SongRefView => ({ id: song.id(), title: song.title() });

const KIND_ORDER = new Map<PostKind, number>(POST_KINDS.map((kind, index) => [kind, index]));

const kindRank = (kind: PostKind | null): number => (kind === null ? POST_KINDS.length : (KIND_ORDER.get(kind) ?? POST_KINDS.length));

const frenchOrder = (a: string, b: string): number => a.localeCompare(b, 'fr', { numeric: true });

export const linkName = (link: FileLink): string => {
    const location = link.location();
    return LibraryPath.baseName(location.kind === 'absolute' ? location.absolutePath : location.relativePath);
};

export const probeView = (header: VideoHeader | null | undefined): ClipProbeView | null =>
    header === null || header === undefined || header.format === 'other'
        ? null
        : { seconds: header.seconds, orientation: header.orientation };

export interface FootageFiles {
    readonly readings: LinkReadings;
    readonly probes: ReadonlyMap<string, VideoHeader | null>;
    readonly home: string;
}

export class FootageViews {
    private readonly readingCache = new Map<string, ClipReading>();

    constructor(
        private readonly index: CatalogIndex,
        private readonly plan: PublishingPlan,
        private readonly today: Day,
        private readonly missing: ReadonlySet<Id<'FileLink'>> = new Set(),
    ) {}

    facts(): readonly ClipFacts[] {
        return this.index.clipFacts();
    }

    factsOf(linkId: Id<'FileLink'>): ClipFacts | null {
        return this.facts().find((clip) => clip.linkId === linkId) ?? null;
    }

    target(key: PostKey): PickedPost | null {
        const planned = this.plan.post(key);
        if (planned !== null) {
            return planned;
        }
        const record = this.index.posts().find((post) => post.key().equals(key));
        if (record !== undefined) {
            return { key, day: record.day(), status: record.status(), kind: record.kind(), songId: record.songId() };
        }
        const stepId = key.stepId();
        return stepId === null ? null : this.stepTarget(key, stepId);
    }

    reading(clip: ClipFacts): ClipReading {
        let reading = this.readingCache.get(clip.linkId);
        if (reading === undefined) {
            reading = ClipStates.of(clip, clip.postKey === null ? null : this.target(clip.postKey));
            this.readingCache.set(clip.linkId, reading);
        }
        return reading;
    }

    clipRefs(planned: PlannedPost): ClipRefView[] {
        return this.index.linksAmong(planned.clipIds).map((link) => ({
            linkId: link.id(),
            name: linkName(link),
            missing: this.missing.has(link.id()),
        }));
    }

    clipNote(planned: PlannedPost): ClipNote | null {
        if (planned.stockLeft === null || planned.clipIds.length > 0) {
            return null;
        }
        if (WorkStatuses.isOpen(planned.status)) {
            return planned.stockLeft > 0 ? 'pick' : 'none_left';
        }
        return planned.status === WorkStatus.Done ? 'which' : null;
    }

    stepCounts(stepId: Id<'PlanStep'>): ClipCountView | null {
        return this.counts(this.facts().filter((clip) => clip.stepId === stepId));
    }

    songCounts(songId: Id<'Song'>): ClipCountView | null {
        return this.counts(this.facts().filter((clip) => clip.songId === songId));
    }

    page(files: FootageFiles): FootageView {
        const clips = this.facts().flatMap((clip) => {
            const link = this.index.link(clip.linkId);
            const reading = files.readings.get(clip.linkId);
            return link === null || reading === undefined
                ? []
                : [this.clipView(clip, link, files, FileLinkViews.view(reading, files.home))];
        });
        return {
            today: this.today.toString(),
            clips: clips.sort(
                (a, b) =>
                    (a.song === null ? 1 : 0) - (b.song === null ? 1 : 0) ||
                    frenchOrder(a.song?.title ?? '', b.song?.title ?? '') ||
                    kindRank(a.kind) - kindRank(b.kind) ||
                    frenchOrder(a.link.name, b.link.name) ||
                    frenchOrder(a.link.id, b.link.id),
            ),
            stock: this.stock(),
            shoots: this.shoots(files),
            batchShoots: this.batchShoots(files),
        };
    }

    private stepTarget(key: PostKey, stepId: Id<'PlanStep'>): PickedPost | null {
        for (const release of this.index.releases()) {
            const step = this.index
                .planOf(release)
                .steps()
                .find((candidate) => candidate.id() === stepId);
            if (step !== undefined) {
                const day = StepPosts.dayOf(step, release.releaseOn(), this.index.zone);
                return day === null
                    ? null
                    : { key, day, status: step.status(), kind: StepPosts.kindOf(step.key()), songId: this.plan.facts.focusOf(release) };
            }
        }
        return null;
    }

    private counts(clips: readonly ClipFacts[]): ClipCountView | null {
        if (clips.length === 0) {
            return null;
        }
        return { count: clips.length, ready: clips.filter((clip) => this.reading(clip).state === ClipState.Ready).length };
    }

    private seriesRefOf(seriesId: Id<'Series'> | null): BatchShootView['series'] {
        const series = seriesId === null ? null : this.index.findSeries(seriesId);
        return series === null ? null : { id: series.id(), name: series.name() };
    }

    private songRefOf(songId: Id<'Song'> | null): SongRefView | null {
        const song = songId === null ? null : this.index.findSong(songId);
        return song === null ? null : songRef(song);
    }

    private clipView(clip: ClipFacts, link: FileLink, files: FootageFiles, view: ClipView['link']): ClipView {
        const reading = this.reading(clip);
        const post = reading.post;
        return {
            link: view,
            song: this.songRefOf(clip.songId),
            kind: clip.kind,
            source: clip.source,
            seriesId: clip.shootId === null ? null : this.index.shoot(clip.shootId).seriesId(),
            origin: this.originOf(link),
            readyOn: clip.readyOn.toString(),
            state: reading.state,
            pickedFor:
                post === null
                    ? null
                    : {
                          key: post.key.toString(),
                          day: post.day.toString(),
                          kind: post.kind,
                          song: this.songRefOf(post.songId),
                          status: post.status,
                      },
            usedOn: reading.usedOn?.toString() ?? null,
            usedByHand: reading.usedByHand,
            probe: probeView(files.probes.get(clip.linkId)),
        };
    }

    private originOf(link: FileLink): ClipView['origin'] {
        const target = link.target();
        if (target.type === LinkTargetType.PlanStep) {
            const holder = this.stepHolder(target.id);
            return holder === null
                ? null
                : {
                      release: releaseRef(holder.release, this.today),
                      step: { id: holder.step.id(), title: holder.step.title(), templateKey: holder.step.key() },
                  };
        }
        if (target.type === LinkTargetType.Song) {
            const song = this.songRefOf(target.id as Id<'Song'>);
            return song === null ? null : { song };
        }
        if (target.type === LinkTargetType.Shoot) {
            const shoot = this.index.shoots().find((candidate) => candidate.id() === target.id) ?? null;
            return shoot === null ? null : { shoot: { id: shoot.id(), day: shoot.day().toString() } };
        }
        if (target.type === LinkTargetType.Stage) {
            const owner = this.index.songs().find((song) => song.stages().some((stage) => stage.id() === target.id)) ?? null;
            return owner === null ? null : { song: songRef(owner) };
        }
        return null;
    }

    private stepHolder(stepId: string): { release: Release; step: PlanStep } | null {
        for (const release of this.index.releases()) {
            const step = this.index
                .planOf(release)
                .steps()
                .find((candidate) => candidate.id() === stepId);
            if (step !== undefined) {
                return { release, step };
            }
        }
        return null;
    }

    private stock(): FootageStockView[] {
        const bySong = new Map<string, Map<PostKind, { ready: number; picked: number; used: number }>>();
        for (const clip of this.facts()) {
            if (clip.songId === null || clip.kind === null) {
                continue;
            }
            const kinds = bySong.get(clip.songId) ?? new Map<PostKind, { ready: number; picked: number; used: number }>();
            const counts = kinds.get(clip.kind) ?? { ready: 0, picked: 0, used: 0 };
            const state = this.reading(clip).state;
            kinds.set(clip.kind, {
                ready: counts.ready + (state === ClipState.Ready ? 1 : 0),
                picked: counts.picked + (state === ClipState.Picked ? 1 : 0),
                used: counts.used + (state === ClipState.Used ? 1 : 0),
            });
            bySong.set(clip.songId, kinds);
        }
        return [...bySong.entries()]
            .flatMap(([songId, kinds]) => {
                const song = this.songRefOf(songId as Id<'Song'>);
                return song === null
                    ? []
                    : [
                          {
                              song,
                              kinds: [...kinds.entries()]
                                  .sort(([a], [b]) => kindRank(a) - kindRank(b))
                                  .map(([kind, counts]) => ({ kind, ...counts })),
                          },
                      ];
            })
            .sort((a, b) => frenchOrder(a.song.title, b.song.title) || frenchOrder(a.song.id, b.song.id));
    }

    private batchShoots(files: FootageFiles): BatchShootView[] {
        return [...this.index.shoots()].reverse().flatMap((shoot): BatchShootView[] => {
            const videos = this.index.posts().filter((post) => post.shootId() === shoot.id());
            if (videos.length === 0 && this.index.linksOf({ type: LinkTargetType.Shoot, id: shoot.id() }).length === 0) {
                return [];
            }
            const songs: BatchShootView['songs'] = [];
            for (const post of [...videos].sort((a, b) => a.day().epochDays() - b.day().epochDays())) {
                const song = this.songRefOf(post.songId());
                const group = songs.find((candidate) => candidate.song.id === song?.id);
                if (group !== undefined) {
                    group.count += 1;
                } else if (song !== null) {
                    songs.push({ song, count: 1 });
                }
            }
            const clips = this.facts().filter((clip) => clip.shootId === shoot.id());
            return [
                {
                    id: shoot.id(),
                    day: shoot.day().toString(),
                    series: this.seriesRefOf(shoot.seriesId()),
                    videos: videos.length,
                    posted: videos.filter((post) => post.status() === WorkStatus.Done).length,
                    cut: videos.filter((post) => post.isOpen() && post.progress() === VideoProgress.Cut).length,
                    toCut: videos.filter((post) => post.isOpen() && post.progress() === VideoProgress.Shot).length,
                    songs,
                    folder: this.folderOf({ type: LinkTargetType.Shoot, id: shoot.id() }, files),
                    clips: clips.length,
                    withSong: clips.filter((clip) => clip.songId !== null).length,
                },
            ];
        });
    }

    private folderOf(target: LinkTarget, files: FootageFiles): BatchShootView['folder'] {
        const folder = this.index.linksOf(target).find((link) => link.kind() === FileKind.Folder) ?? null;
        if (folder === null) {
            return null;
        }
        const reading = files.readings.get(folder.id());
        return {
            linkId: folder.id(),
            name: linkName(folder),
            path: LinkReader.pathOf(folder, this.index.rootMap()),
            missing: reading === undefined ? this.missing.has(folder.id()) : !reading.facts.exists,
        };
    }

    private shoots(files: FootageFiles): FootageShootView[] {
        return this.index.releases().flatMap((release) =>
            this.index
                .planOf(release)
                .steps()
                .flatMap((step): FootageShootView[] => {
                    const key = step.key();
                    if (key === null || ClipSources.ofStep(key) === ClipSource.Other) {
                        return [];
                    }
                    const counts = this.stepCounts(step.id());
                    if (counts === null && step.status() === WorkStatus.Skipped) {
                        return [];
                    }
                    const completedAt = step.completedAt();
                    return [
                        {
                            release: releaseRef(release, this.today),
                            step: {
                                id: step.id(),
                                templateKey: key,
                                title: step.title(),
                                status: step.status(),
                                doneOn:
                                    step.status() === WorkStatus.Done && completedAt !== null
                                        ? Day.at(completedAt, this.index.zone).toString()
                                        : null,
                            },
                            folder: this.folderOf({ type: LinkTargetType.PlanStep, id: step.id() }, files),
                            clips: counts?.count ?? 0,
                            ready: counts?.ready ?? 0,
                        },
                    ];
                }),
        );
    }
}
