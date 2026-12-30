import type { TaskFeedClosed, TaskFeedItem, TaskItemKind as WireKind } from '../../../contract/taskFeed';
import type { Release } from '../../Catalog/Domain/Release';
import { GateKind } from '../../Planning/Domain/Gate';
import type { NeededByDay } from '../../Planning/Domain/NeededBy';
import type { PlanStep } from '../../Planning/Domain/PlanStep';
import { StepCatalogue } from '../../Planning/Domain/Template/StepCatalogue';
import type { Language } from '../../Preferences/Domain/Language';
import type { PostPlatforms } from '../../Preferences/Domain/PostPlatforms';
import type { PlannedPost } from '../../Publishing/Domain/PlannedPost';
import { PostKey } from '../../Publishing/Domain/PostKey';
import { PostOrigin } from '../../Publishing/Domain/PostOrigin';
import { HORIZON_DAYS } from '../../Publishing/Domain/PublishingConstants';
import type { PublishingPlan } from '../../Publishing/Domain/PublishingPlan';
import { ShootBatch } from '../../Publishing/Domain/ShootBatch';
import { VideoProgress } from '../../Publishing/Domain/VideoProgress';
import type { Day } from '../../Shared/Domain/Day';
import type { Instant } from '../../Shared/Domain/Instant';
import { WorkStatus, WorkStatuses } from '../../Shared/Domain/WorkStatus';
import type { Song } from '../../Studio/Domain/Song';
import { SongState, SongStates } from '../../Studio/Domain/SongState';
import type { Stage } from '../../Studio/Domain/Stage';
import { StageKey } from '../../Studio/Domain/StageKey';
import { TaskItemId } from '../Domain/TaskItemId';
import type { CatalogIndex } from '../../Publishing/Application/CatalogIndex';
import { linkName } from '../../Publishing/Application/FootageViews';
import type { ReleaseViews } from '../../Overview/Application/ReleaseViews';
import { shootTitle, TaskText, type CatalogueTitles } from './CatalogueTitles';
import type { Digest } from './Digest';

export const CLOSED_SHOWN_DAYS = 30;

const DAY_MS = 86_400_000;
const KIND_ORDER: Readonly<Record<WireKind, number>> = { stage: 0, step: 1, post: 2 };

interface Draft {
    readonly id: TaskItemId;
    readonly title: string;
    readonly due: Day | null;
    readonly tags: readonly string[];
    readonly lines: readonly string[];
}

export interface TaskFeedContext {
    readonly index: CatalogIndex;
    readonly views: ReleaseViews;
    readonly today: Day;
    readonly now: Instant;
    readonly language: Language;
    readonly platforms: PostPlatforms;
}

const compareDrafts = (a: TaskFeedItem, b: TaskFeedItem): number =>
    (a.due ?? '9999-12-31').localeCompare(b.due ?? '9999-12-31') || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.id.localeCompare(b.id);

export class TaskFeed {
    private readonly since: number;

    constructor(
        private readonly context: TaskFeedContext,
        private readonly titles: CatalogueTitles,
        private readonly digest: Digest,
    ) {
        this.since = context.now.epochMs() - CLOSED_SHOWN_DAYS * DAY_MS;
    }

    open(): TaskFeedItem[] {
        const stages = this.neededStages();
        const listed = new Set(stages.map((draft) => draft.id.toString()));
        const drafts = [...stages, ...this.steps(), ...this.studio().filter((draft) => !listed.has(draft.id.toString())), ...this.posts()];
        return drafts.map((draft) => this.item(draft)).sort(compareDrafts);
    }

    closed(): TaskFeedClosed[] {
        const closed: TaskFeedClosed[] = [];
        const push = (id: TaskItemId, status: WorkStatus, at: Instant | null): void => {
            if (at !== null && at.epochMs() >= this.since && (status === WorkStatus.Done || status === WorkStatus.Skipped)) {
                closed.push({ id: id.toString(), status, at: at.toString() });
            }
        };
        for (const release of this.context.index.releases()) {
            for (const step of this.context.index.planOf(release).steps()) {
                if (!step.isGated()) {
                    push(TaskItemId.step(step.id()), step.status(), step.completedAt());
                }
            }
        }
        for (const song of this.context.index.songs()) {
            for (const stage of song.stages()) {
                push(TaskItemId.stage(stage.id()), stage.status(), stage.completedAt());
            }
        }
        const shoots = new Set<string>();
        for (const planned of this.plan().posts) {
            if (planned.origin !== PostOrigin.Step) {
                push(TaskItemId.post(planned.key), planned.status, planned.completedAt);
            }
            const shotAt = planned.record?.shotAt() ?? null;
            if (shotAt === null) {
                continue;
            }
            const cutAt = planned.record?.cutAt() ?? null;
            push(TaskItemId.cut(planned.key), cutAt === null ? planned.status : WorkStatus.Done, cutAt ?? planned.completedAt);
            const shoot = planned.record?.shootId() ?? String(shotAt.epochMs());
            if (!shoots.has(shoot)) {
                shoots.add(shoot);
                push(TaskItemId.shoot(planned.key), WorkStatus.Done, shotAt);
            }
        }
        return closed.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
    }

    private plan(): PublishingPlan {
        return this.context.views.publishing().plan;
    }

    private text(key: TaskText, params: Readonly<Record<string, string | number>> = {}): string {
        return this.titles.text(this.context.language, key, params);
    }

    private day(day: Day): string {
        return this.titles.day(this.context.language, day);
    }

    private item(draft: Draft): TaskFeedItem {
        const due = draft.due?.toString() ?? null;
        const block = draft.lines
            .filter((line) => line.length > 0)
            .map((line) => line.replace(/^[#+@\s]+/u, ''))
            .join('\n');
        const tags = [...draft.tags];
        return {
            id: draft.id.toString(),
            kind: draft.id.wireKind(),
            rev: this.digest.short(JSON.stringify([draft.title, due, tags, block])),
            title: draft.title,
            due,
            tags,
            block,
        };
    }

    stepTitle(step: PlanStep): string {
        const key = step.key();
        return step.title() ?? (key === null ? '' : this.titles.step(this.context.language, key));
    }

    stageTitle(stage: Stage, song: Song): string {
        const key = stage.key();
        const name = stage.title() ?? (key === null ? '' : this.titles.stage(this.context.language, key));
        return this.text(TaskText.TitleStage, { stage: name, song: song.title() });
    }

    postTitle(planned: PlannedPost): string {
        const kind = this.ownTitle(planned) ?? this.kindName(planned);
        const song = planned.songId === null ? null : this.context.index.findSong(planned.songId);
        return song === null ? this.text(TaskText.TitlePostAlone, { kind }) : this.text(TaskText.TitlePost, { kind, song: song.title() });
    }

    videoName(planned: PlannedPost): string {
        const song = planned.songId === null ? null : this.context.index.findSong(planned.songId);
        if (planned.title !== null || song === null) {
            return this.ownTitle(planned) ?? this.kindName(planned);
        }
        return planned.kind === null ? song.title() : `${this.kindName(planned)}, ${song.title()}`;
    }

    private ownTitle(planned: PlannedPost): string | null {
        const series = planned.seriesId === null ? null : this.context.index.findSeries(planned.seriesId);
        const told = planned.title !== null && planned.kind !== null && series?.hasSeveralVideos() === true;
        return told ? `${planned.title} (${this.kindName(planned)})` : planned.title;
    }

    private kindName(planned: PlannedPost): string {
        if (planned.kind !== null) {
            return this.titles.postKind(this.context.language, planned.kind).name;
        }
        const series = planned.seriesId === null ? null : this.context.index.findSeries(planned.seriesId);
        return series?.name() ?? this.text(TaskText.NameVideo);
    }

    private seriesLine(planned: PlannedPost): string {
        const series = planned.seriesId === null ? null : this.context.index.findSeries(planned.seriesId);
        return series === null || planned.episode === null
            ? ''
            : this.text(TaskText.BlockSeries, { series: series.name(), n: planned.episode });
    }

    private platformsLine(): string {
        const names = this.context.platforms.all().map((platform) => this.titles.platform(this.context.language, platform));
        const [first, ...others] = names;
        if (first === undefined) {
            return '';
        }
        return others.length === 0
            ? this.text(TaskText.BlockPlatform, { first })
            : this.text(TaskText.BlockPlatforms, { first, others: this.titles.list(this.context.language, others) });
    }

    private dueLine(release: Release, deadline: Day): string {
        const releaseOn = release.releaseOn();
        if (releaseOn === null) {
            return this.text(TaskText.BlockDueAlone, { release: release.title(), day: this.day(deadline) });
        }
        const offset = releaseOn.daysUntil(deadline);
        const label = offset === 0 ? 'D' : `D${offset < 0 ? '−' : '+'}${String(Math.abs(offset))}`;
        return this.text(TaskText.BlockDue, { release: release.title(), day: this.day(deadline), offset: label });
    }

    private steps(): Draft[] {
        const { index, views } = this.context;
        return index.releases().flatMap((release) =>
            views.readings(release).flatMap((reading): Draft[] => {
                const { step, deadline, status } = reading;
                if (deadline === null || step.isGated() || !WorkStatuses.isOpen(status)) {
                    return [];
                }
                const video = views.publishing().video(release, step);
                const planned = video === null ? null : this.plan().post(PostKey.step(step.id()));
                const lines = [this.dueLine(release, deadline)];
                if (video !== null) {
                    const kind = this.titles.postKind(this.context.language, video.kind).name;
                    lines.push(this.text(TaskText.BlockVideo, { kind, song: video.song.title }), this.platformsLine());
                    if (video.inReleaseWeekOf !== null) {
                        lines.push(this.text(TaskText.BlockInReleaseWeek, { release: video.inReleaseWeekOf.title }));
                    }
                    if (planned !== null) {
                        lines.push(this.clipLine(planned));
                    }
                }
                const title = planned === null ? this.stepTitle(step) : this.postTitle(planned);
                return [{ id: TaskItemId.step(step.id()), title, due: deadline, tags: [release.title()], lines }];
            }),
        );
    }

    private neededStages(): Draft[] {
        const { index, today } = this.context;
        return index.songs().flatMap((song) => {
            const seen = new Set<string>();
            return index.neededBy(song.id(), today).flatMap((need): Draft[] => {
                const stage = song.stage(need.stage);
                if (stage === null || stage.isClosed() || seen.has(stage.id())) {
                    return [];
                }
                seen.add(stage.id());
                return [
                    {
                        id: TaskItemId.stage(stage.id()),
                        title: this.stageTitle(stage, song),
                        due: need.day,
                        tags: [need.release.title()],
                        lines: [this.neededLine(need)],
                    },
                ];
            });
        });
    }

    private neededLine(need: NeededByDay): string {
        const entry = StepCatalogue.entries().find(
            (candidate) => candidate.gate?.kind === GateKind.Stage && candidate.gate.stage === need.stage,
        );
        const songs = this.context.index.songsOf(need.release);
        const done = songs.filter((song) => song.stage(need.stage)?.isClosed() === true).length;
        const count = this.text(need.stage === StageKey.Mixing ? TaskText.BlockMixed : TaskText.BlockMastered, {
            done,
            total: songs.length,
        });
        return this.text(TaskText.BlockNeededBy, {
            step: entry === undefined ? '' : this.titles.step(this.context.language, entry.key),
            release: need.release.title(),
            day: this.day(need.day),
            count,
        });
    }

    private studio(): Draft[] {
        return this.context.index.songs().flatMap((song): Draft[] => {
            const stage = song.currentStage();
            if (stage === null || stage.isClosed() || SongStates.of(song) !== SongState.InProgress) {
                return [];
            }
            return [
                {
                    id: TaskItemId.stage(stage.id()),
                    title: this.stageTitle(stage, song),
                    due: null,
                    tags: [this.text(TaskText.TagStudio)],
                    lines: [this.text(TaskText.BlockCurrent, { position: stage.position() + 1, total: song.stages().length })],
                },
            ];
        });
    }

    private posts(): Draft[] {
        const { today } = this.context;
        const drafts = this.plan()
            .between(today, today.plus(HORIZON_DAYS))
            .filter((planned) => WorkStatuses.isOpen(planned.status))
            .flatMap((planned): Draft[] => {
                const posts: Draft[] =
                    planned.origin === PostOrigin.Step
                        ? []
                        : [
                              {
                                  id: TaskItemId.post(planned.key),
                                  title: this.postTitle(planned),
                                  due: planned.day,
                                  tags: [this.text(TaskText.TagPosts)],
                                  lines: [
                                      this.seriesLine(planned),
                                      this.platformsLine(),
                                      planned.kind === null ? '' : this.titles.postKind(this.context.language, planned.kind).how,
                                      planned.notes ?? '',
                                      this.clipLine(planned),
                                  ],
                              },
                          ];
                if (planned.progress !== VideoProgress.Shot) {
                    return posts;
                }
                const cut: Draft = {
                    id: TaskItemId.cut(planned.key),
                    title: this.text(TaskText.TitleCut, { video: this.videoName(planned) }),
                    due: planned.day,
                    tags: [this.text(TaskText.TagCut)],
                    lines: [this.text(TaskText.BlockCut, { day: this.day(planned.day) }), planned.notes ?? '', this.clipLine(planned)],
                };
                return [cut, ...posts];
            });
        return [...this.shoots(), ...drafts];
    }

    private shoots(): Draft[] {
        const { index, today, language } = this.context;
        return ShootBatch.next(this.plan().posts, today, (seriesId) => index.shootSize(seriesId)).flatMap((batch): Draft[] => {
            const first = batch[0];
            if (first === undefined) {
                return [];
            }
            const series = first.seriesId === null ? null : index.findSeries(first.seriesId);
            return [
                {
                    id: TaskItemId.shoot(first.key),
                    title: shootTitle(this.titles, language, batch.length, series?.name() ?? null),
                    due: first.day,
                    tags: [this.text(TaskText.TagShoot)],
                    lines: [
                        ...ShootBatch.bySong(batch, (id) => index.findSeries(id)?.name() ?? null).map((group) => {
                            const song = group.songId === null ? null : index.findSong(group.songId);
                            return this.text(TaskText.BlockShootSong, { n: group.count, video: song?.title() ?? group.title ?? '' });
                        }),
                        this.text(TaskText.BlockShootFirst, { day: this.day(first.day) }),
                    ],
                },
            ];
        });
    }

    private clipLine(planned: PlannedPost): string {
        const { index, language } = this.context;
        if (planned.clipIds.length > 0) {
            const names = index.linksAmong(planned.clipIds).map((link) => linkName(link));
            return this.text(names.length === 1 ? TaskText.BlockClip : TaskText.BlockClips, { names: this.titles.list(language, names) });
        }
        const song = planned.songId === null ? null : index.findSong(planned.songId);
        if (planned.stockLeft === null || song === null) {
            return '';
        }
        const params = { n: planned.stockLeft, song: song.title() };
        if (planned.stockLeft === 0) {
            return this.text(TaskText.BlockNoneLeft, params);
        }
        return this.text(planned.stockLeft === 1 ? TaskText.BlockClipReady : TaskText.BlockClipsReady, params);
    }
}
