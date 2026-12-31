import { SP_JOURNAL_FORMAT, SP_JOURNAL_VERSION } from '../../../../contract/taskFeed';
import type { JournalIssue } from '../../../../contract/views';
import type { PlanRepository } from '../../../Planning/Domain/PlanRepository';
import type { Language } from '../../../Preferences/Domain/Language';
import type { PostKey } from '../../../Publishing/Domain/PostKey';
import type { PostRepository } from '../../../Publishing/Domain/PostRepository';
import { Shoot } from '../../../Publishing/Domain/Shoot';
import { ShootBatch } from '../../../Publishing/Domain/ShootBatch';
import type { ShootRepository } from '../../../Publishing/Domain/ShootRepository';
import { VideoProgress } from '../../../Publishing/Domain/VideoProgress';
import { DomainException } from '../../../Shared/Domain/Exception/DomainException';
import { NotFound } from '../../../Shared/Domain/Exception/NotFound';
import { Day } from '../../../Shared/Domain/Day';
import { newId } from '../../../Shared/Domain/Id';
import { Instant } from '../../../Shared/Domain/Instant';
import { WorkStatus } from '../../../Shared/Domain/WorkStatus';
import type { SongRepository } from '../../../Studio/Domain/SongRepository';
import { EventResolution, type Resolution, type SharedItemState } from '../../Domain/EventResolution';
import { JournalEvents, type JournalEvent } from '../../Domain/JournalEvent';
import { TaskItemKind, type TaskItemId } from '../../Domain/TaskItemId';
import type { TaskSharing } from '../../Domain/TaskSharing';
import type { TaskSharingRepository } from '../../Domain/TaskSharingRepository';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { Logger } from '../../../Shared/Application/Logger';
import type { ShowSessionHandler } from '../../../Preferences/Application/ShowSession/ShowSessionHandler';
import { PostRows, type ResolvedPost } from '../../../Publishing/Application/PostRows';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { shootTitle, TaskText, type CatalogueTitles } from '../CatalogueTitles';
import type { JournalReader } from '../JournalReader';

export const UNEXPECTED_EVENT_ERROR = 'shared.unexpected';

export interface JournalOutcome {
    readonly applied: number;
    readonly refused: number;
    readonly acknowledged: number;
}

const NOTHING: JournalOutcome = { applied: 0, refused: 0, acknowledged: 0 };

interface Target {
    readonly state: SharedItemState;
    readonly title: string;
    readonly apply: (resolution: Extract<Resolution, { type: 'set' }>) => void;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export class ApplyTaskJournalHandler {
    private problem: JournalIssue | null = null;

    constructor(
        private readonly sharing: TaskSharingRepository,
        private readonly journal: JournalReader,
        private readonly reader: CatalogReader,
        private readonly plans: PlanRepository,
        private readonly songs: SongRepository,
        private readonly posts: PostRepository,
        private readonly shoots: ShootRepository,
        private readonly session: ShowSessionHandler,
        private readonly titles: CatalogueTitles,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly changed: (now: Instant) => void,
        private readonly logger: Logger,
    ) {}

    issue(): JournalIssue | null {
        return this.problem;
    }

    async handle(): Promise<JournalOutcome> {
        const sharing = this.sharing.find();
        if (sharing?.isEnabled() !== true) {
            return NOTHING;
        }
        const read = await this.journal.read();
        if (read.type === 'unchanged') {
            return NOTHING;
        }
        if (read.type === 'missing') {
            this.problem = null;
            return NOTHING;
        }
        let raw: unknown;
        try {
            raw = JSON.parse(read.text);
        } catch {
            this.problem = 'unreadable';
            return NOTHING;
        }
        if (!isRecord(raw) || raw['format'] !== SP_JOURNAL_FORMAT || typeof raw['version'] !== 'number' || !Array.isArray(raw['events'])) {
            this.problem = 'unknown_format';
            return NOTHING;
        }
        if (Math.trunc(raw['version']) > SP_JOURNAL_VERSION) {
            this.problem = 'newer_version';
            return NOTHING;
        }
        const epoch = raw['epoch'];
        if (typeof epoch !== 'string' || epoch.length === 0 || epoch.length > 64) {
            this.problem = 'unknown_format';
            return NOTHING;
        }
        const instance = sharing.instanceId();
        const seen = this.seenAt(raw['feedSeen'], instance);
        if (seen === 'other') {
            this.problem = 'other_instance';
        } else {
            this.problem = null;
        }
        const from = sharing.expects(epoch);
        const events = JournalEvents.inOrder(
            raw['events'].flatMap((candidate) => {
                const event = JournalEvents.parse(candidate);
                return event !== null && event.instance === instance && event.seq > from ? [event] : [];
            }),
        );
        const now = this.today.now();
        let applied = 0;
        let refused = 0;
        for (const event of events) {
            const outcome = this.apply(epoch, event, now, (current) => {
                current.applied(epoch, event.seq);
            });
            applied += outcome === 'applied' ? 1 : 0;
            refused += outcome === 'refused' ? 1 : 0;
        }
        this.transaction.run(() => {
            const current = this.sharing.find();
            if (current !== null) {
                if (seen instanceof Instant) {
                    current.seen(seen);
                }
                current.counted(applied, now);
                this.sharing.save(current);
            }
        });
        if (events.length > 0) {
            this.changed(now);
        }
        return { applied, refused, acknowledged: events.length };
    }

    private seenAt(raw: unknown, instance: string): Instant | 'other' | null {
        if (!isRecord(raw) || typeof raw['instance'] !== 'string' || typeof raw['at'] !== 'string') {
            return null;
        }
        if (raw['instance'] !== instance) {
            return 'other';
        }
        try {
            return Instant.of(raw['at']);
        } catch {
            return null;
        }
    }

    apply(epoch: string, event: JournalEvent, now: Instant, record: (sharing: TaskSharing) => void): 'applied' | 'refused' | 'none' {
        const language = this.session.handle().language;
        try {
            return this.transaction.run(() => {
                const sharing = this.mustFind();
                const target = event.item === null ? null : this.target(event.item, language, now);
                const resolution = EventResolution.resolve(event, target?.state ?? null, now);
                let outcome: 'applied' | 'refused' | 'none' = 'none';
                if (resolution.type === 'set' && target !== null) {
                    try {
                        target.apply(resolution);
                        outcome = 'applied';
                    } catch (error) {
                        if (!(error instanceof DomainException)) {
                            throw error;
                        }
                        this.refuse(sharing, epoch, event, target.title, error.key, error.params, now);
                        outcome = 'refused';
                    }
                } else if (resolution.type === 'refuse' && target !== null) {
                    this.refuse(sharing, epoch, event, target.title, resolution.error.key, resolution.error.params, now);
                    outcome = 'refused';
                }
                record(sharing);
                this.sharing.save(sharing);
                return outcome;
            });
        } catch (error) {
            this.logger.error(`Task event ${String(event.seq)} failed`, error);
            this.transaction.run(() => {
                const sharing = this.mustFind();
                this.refuse(sharing, epoch, event, event.rawItem, UNEXPECTED_EVENT_ERROR, {}, now);
                record(sharing);
                this.sharing.save(sharing);
            });
            return 'refused';
        }
    }

    private mustFind(): TaskSharing {
        const sharing = this.sharing.find();
        if (sharing === null) {
            throw new Error('Task sharing disappeared while applying the journal.');
        }
        return sharing;
    }

    private refuse(
        sharing: TaskSharing,
        epoch: string,
        event: JournalEvent,
        title: string,
        type: string,
        params: Readonly<Record<string, string | number>>,
        now: Instant,
    ): void {
        sharing.refuse({ epoch, event: event.seq, at: now.toString(), item: event.rawItem, title, type, params: { ...params } });
    }

    private target(item: TaskItemId, language: Language, now: Instant): Target | null {
        try {
            switch (item.ref.kind) {
                case TaskItemKind.Step:
                    return this.stepTarget(item.ref.id, language);
                case TaskItemKind.Stage:
                    return this.stageTarget(item.ref.id, language);
                case TaskItemKind.Post:
                    return this.postTarget(item.ref.key, language, now);
                case TaskItemKind.Cut:
                    return this.cutTarget(item.ref.key, language, now);
                case TaskItemKind.Shoot:
                    return this.shootTarget(item.ref.key, language, now);
            }
        } catch (error) {
            if (error instanceof NotFound) {
                return null;
            }
            throw error;
        }
    }

    private stepTarget(id: Parameters<PlanRepository['getByStep']>[0], language: Language): Target | null {
        const plan = this.plans.getByStep(id);
        const step = plan.steps().find((candidate) => candidate.id() === id) ?? null;
        if (step === null) {
            return null;
        }
        const key = step.key();
        return {
            state: { status: step.status(), completedAt: step.completedAt() },
            title: step.title() ?? (key === null ? '' : this.titles.step(language, key)),
            apply: (resolution) => {
                plan.setStepStatus(id, resolution.status, resolution.at);
                this.plans.save(plan);
            },
        };
    }

    private stageTarget(id: Parameters<SongRepository['getByStage']>[0], language: Language): Target | null {
        const song = this.songs.getByStage(id);
        const stage = song.stages().find((candidate) => candidate.id() === id) ?? null;
        if (stage === null) {
            return null;
        }
        const key = stage.key();
        const name = stage.title() ?? (key === null ? '' : this.titles.stage(language, key));
        return {
            state: { status: stage.status(), completedAt: stage.completedAt() },
            title: this.titles.text(language, TaskText.TitleStage, { stage: name, song: song.title() }),
            apply: (resolution) => {
                song.setStageStatus(id, resolution.status, resolution.at);
                this.songs.save(song);
            },
        };
    }

    private postTarget(key: Parameters<typeof PostRows.resolve>[0], language: Language, now: Instant): Target | null {
        const index = new CatalogIndex(this.reader.snapshot());
        const plan = index.publishing(this.today.date());
        const resolved = PostRows.resolve(key, plan, this.posts);
        const status = resolved.planned?.status ?? resolved.record?.status() ?? null;
        if (status === null) {
            return null;
        }
        const kindOf = resolved.planned?.kind ?? resolved.record?.kind() ?? null;
        const songId = resolved.planned?.songId ?? resolved.record?.songId() ?? null;
        const song = songId === null ? null : index.findSong(songId);
        const kind =
            resolved.planned?.title ??
            resolved.record?.title() ??
            (kindOf === null ? this.titles.text(language, TaskText.NameVideo) : this.titles.postKind(language, kindOf).name);
        return {
            state: { status, completedAt: resolved.planned?.completedAt ?? resolved.record?.completedAt() ?? null },
            title:
                song === null
                    ? this.titles.text(language, TaskText.TitlePostAlone, { kind })
                    : this.titles.text(language, TaskText.TitlePost, { kind, song: song.title() }),
            apply: (resolution) => {
                const { post, isNew } = PostRows.rowOf(resolved, () => newId<'Post'>(), now);
                PostRows.store(this.posts, post.withStatus(resolution.status, resolution.at), isNew);
            },
        };
    }

    private cutTarget(key: PostKey, language: Language, now: Instant): Target {
        const index = new CatalogIndex(this.reader.snapshot());
        const resolved = PostRows.resolve(key, index.publishing(this.today.date()), this.posts);
        const cutAt = resolved.record?.cutAt() ?? null;
        const songId = resolved.planned?.songId ?? resolved.record?.songId() ?? null;
        const video =
            resolved.planned?.title ??
            resolved.record?.title() ??
            (songId === null ? null : index.findSong(songId)?.title()) ??
            this.titles.text(language, TaskText.NameVideo);
        return {
            state: cutAt === null ? { status: WorkStatus.Todo, completedAt: null } : { status: WorkStatus.Done, completedAt: cutAt },
            title: this.titles.text(language, TaskText.TitleCut, { video }),
            apply: (resolution) => {
                if (resolution.status === WorkStatus.Done) {
                    this.cut(resolved, resolution.at, now);
                } else if (resolution.status !== WorkStatus.Skipped) {
                    this.progress(resolved, VideoProgress.Shot, resolution.at, now);
                }
            },
        };
    }

    private cut(resolved: ResolvedPost, at: Instant, now: Instant): void {
        const { post, isNew } = PostRows.rowOf(resolved, () => newId<'Post'>(), now);
        const cut = post.withProgress(VideoProgress.Cut, at);
        const stepId = resolved.key.stepId();
        const started = stepId === null && cut.status() === WorkStatus.Todo ? cut.withStatus(WorkStatus.InProgress, at) : cut;
        PostRows.store(this.posts, started, isNew);
        if (stepId !== null && resolved.planned?.status === WorkStatus.Todo) {
            const plan = this.plans.getByStep(stepId);
            plan.setStepStatus(stepId, WorkStatus.InProgress, at);
            this.plans.save(plan);
        }
    }

    private shootTarget(key: PostKey, language: Language, now: Instant): Target {
        const today = this.today.date();
        const index = new CatalogIndex(this.reader.snapshot());
        const plan = index.publishing(today);
        const resolved = PostRows.resolve(key, plan, this.posts);
        const shotAt = resolved.record?.shotAt() ?? null;
        const batch =
            ShootBatch.next(plan.posts, today, (seriesId) => index.shootSize(seriesId)).find((candidate) =>
                candidate.some((planned) => planned.key.toString() === key.toString()),
            ) ?? null;
        const videoSeriesId = resolved.planned === null ? (resolved.record?.seriesId() ?? null) : resolved.planned.seriesId;
        const shotIn = shotAt === null ? null : index.shoots().find((shoot) => shoot.id() === resolved.record?.shootId());
        const seriesId = shotIn === null || shotIn === undefined ? videoSeriesId : shotIn.seriesId();
        const series = seriesId === null ? null : index.findSeries(seriesId);
        const shotWith = resolved.planned === null ? [] : ShootBatch.shotWith(plan.posts, resolved.planned);
        const keys =
            shotAt !== null
                ? shotWith.filter((planned) => planned.progress === VideoProgress.Shot).map((planned) => planned.key)
                : batch !== null
                  ? batch.map((planned) => planned.key)
                  : [key];
        const count = shotAt === null ? keys.length : Math.max(1, shotWith.length);
        return {
            state: shotAt === null ? { status: WorkStatus.Todo, completedAt: null } : { status: WorkStatus.Done, completedAt: shotAt },
            title: shootTitle(this.titles, language, count, series?.name() ?? null),
            apply: (resolution) => {
                if (resolution.status === WorkStatus.Skipped) {
                    return;
                }
                if (resolution.status === WorkStatus.Done && shotAt === null) {
                    const shotOn = Day.at(resolution.at, index.zone);
                    const shoot = Shoot.on(newId<'Shoot'>(), shotOn.isAfter(today) ? today : shotOn, videoSeriesId, today, now);
                    this.shoots.add(shoot);
                    for (const each of keys) {
                        const resolved = PostRows.resolve(each, plan, this.posts);
                        const { post, isNew } = PostRows.rowOf(resolved, () => newId<'Post'>(), now);
                        PostRows.store(this.posts, post.shotIn(shoot.id(), resolution.at), isNew);
                    }
                    return;
                }
                const progress = resolution.status === WorkStatus.Done ? VideoProgress.Shot : VideoProgress.Unshot;
                for (const each of keys) {
                    this.progress(PostRows.resolve(each, plan, this.posts), progress, resolution.at, now);
                }
                this.shoots.removeUnused();
            },
        };
    }

    private progress(resolved: ResolvedPost, progress: VideoProgress, at: Instant, now: Instant): void {
        const { post, isNew } = PostRows.rowOf(resolved, () => newId<'Post'>(), now);
        PostRows.store(this.posts, post.withProgress(progress, at), isNew);
    }
}
