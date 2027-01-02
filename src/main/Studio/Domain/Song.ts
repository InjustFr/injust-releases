import { FileKind } from '../../Library/Domain/FileKind';
import { LinkTargetType } from '../../Library/Domain/LinkTarget';
import type { Day } from '../../Shared/Domain/Day';
import { NotFound, NotFoundSubject } from '../../Shared/Domain/Exception/NotFound';
import { newId, type Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { OptionalText } from '../../Shared/Domain/OptionalText';
import { Title } from '../../Shared/Domain/Title';
import { WorkStatus } from '../../Shared/Domain/WorkStatus';
import { DeclaredInTheFuture } from './Exception/DeclaredInTheFuture';
import { EmptySongTitle } from './Exception/EmptySongTitle';
import { FinalMasterNotOfSong } from './Exception/FinalMasterNotOfSong';
import { InstrumentalHasLyrics } from './Exception/InstrumentalHasLyrics';
import { LyricsBeforeVocalMelody } from './Exception/LyricsBeforeVocalMelody';
import { LyricsDoneBeforeVocalMelody } from './Exception/LyricsDoneBeforeVocalMelody';
import { StageOrderMismatch } from './Exception/StageOrderMismatch';
import type { Isrc } from './Isrc';
import type { Lyrics } from './Lyrics';
import type { MasterCandidate } from './MasterCandidate';
import type { SongCloseness } from './SongCloseness';
import { SongMetadata } from './SongMetadata';
import { SongProgress } from './SongProgress';
import type { SongTake } from './SongTake';
import { SongTraits } from './SongTraits';
import { Stage, type StageData } from './Stage';
import { StageKey } from './StageKey';
import { StageLock } from './StageLock';
import type { StageTemplate } from './StageTemplate';

export const SONG_TITLE_MAX = 120;
export const SONG_NOTES_MAX = 5000;

export type FirstStageStatus = typeof WorkStatus.Todo | typeof WorkStatus.InProgress;

export interface SongData {
    id: Id<'Song'>;
    title: string;
    traits: SongTraits;
    isrc: Isrc | null;
    notes: string | null;
    take: SongTake | null;
    closeness: SongCloseness | null;
    finalMasterLinkId: Id<'FileLink'> | null;
    metadata: SongMetadata;
    lyrics: Lyrics | null;
    sacemDeclaredOn: Day | null;
    shelvedAt: Instant | null;
    createdAt: Instant;
    updatedAt: Instant;
    stages: StageData[];
}

type SongFields = Omit<SongData, 'stages'>;

const renumber = (stages: readonly Stage[]): Stage[] => stages.map((stage, position) => stage.at(position));

export class Song {
    private constructor(
        private fields: SongFields,
        private stageList: readonly Stage[],
    ) {}

    static create(
        id: Id<'Song'>,
        title: string,
        template: StageTemplate,
        now: Instant,
        firstStageStatus: FirstStageStatus = WorkStatus.Todo,
    ): Song {
        const stages = template
            .keys()
            .map((key, position) =>
                Stage.fromTemplate(newId<'Stage'>(), key, position, position === 0 ? firstStageStatus : WorkStatus.Todo, now),
            );
        return new Song(
            {
                id,
                title: Song.normalizedTitle(title),
                traits: SongTraits.none(),
                isrc: null,
                notes: null,
                take: null,
                closeness: null,
                finalMasterLinkId: null,
                metadata: SongMetadata.empty(),
                lyrics: null,
                sacemDeclaredOn: null,
                shelvedAt: null,
                createdAt: now,
                updatedAt: now,
            },
            stages,
        );
    }

    static restore(data: SongData): Song {
        const { stages, ...fields } = data;
        const restored = stages.map((stage) => Stage.restore(stage)).sort((a, b) => a.position() - b.position());
        return new Song({ ...fields }, restored);
    }

    toState(): SongData {
        return { ...this.fields, stages: this.stageList.map((stage) => stage.toState()) };
    }

    id(): Id<'Song'> {
        return this.fields.id;
    }

    title(): string {
        return this.fields.title;
    }

    traits(): SongTraits {
        return this.fields.traits;
    }

    isrc(): Isrc | null {
        return this.fields.isrc;
    }

    notes(): string | null {
        return this.fields.notes;
    }

    take(): SongTake | null {
        return this.fields.take;
    }

    closeness(): SongCloseness | null {
        return this.fields.closeness;
    }

    finalMasterLinkId(): Id<'FileLink'> | null {
        return this.fields.finalMasterLinkId;
    }

    metadata(): SongMetadata {
        return this.fields.metadata;
    }

    lyrics(): Lyrics | null {
        return this.fields.lyrics;
    }

    sacemDeclaredOn(): Day | null {
        return this.fields.sacemDeclaredOn;
    }

    shelvedAt(): Instant | null {
        return this.fields.shelvedAt;
    }

    isShelved(): boolean {
        return this.fields.shelvedAt !== null;
    }

    createdAt(): Instant {
        return this.fields.createdAt;
    }

    updatedAt(): Instant {
        return this.fields.updatedAt;
    }

    stages(): readonly Stage[] {
        return this.stageList;
    }

    stage(key: StageKey): Stage | null {
        return this.stageList.find((stage) => stage.is(key)) ?? null;
    }

    progress(): number {
        return SongProgress.of(this.stageList);
    }

    currentStage(): Stage | null {
        return (
            this.stageList.find((stage) => stage.status() === WorkStatus.InProgress) ??
            this.stageList.find((stage) => stage.status() === WorkStatus.Todo) ??
            null
        );
    }

    lockOf(stage: Stage): StageLock | null {
        if (!stage.is(StageKey.Lyrics) || !stage.isOpen()) {
            return null;
        }
        return this.lyricsLock();
    }

    rename(title: string, now: Instant): void {
        this.fields = { ...this.fields, title: Song.normalizedTitle(title), updatedAt: now };
    }

    describe(notes: string | null, now: Instant): void {
        this.fields = { ...this.fields, notes: OptionalText.of(notes, SONG_NOTES_MAX), updatedAt: now };
    }

    judge(take: SongTake | null, now: Instant): boolean {
        if (this.fields.take === take) {
            return false;
        }
        this.fields = { ...this.fields, take, updatedAt: now };
        return true;
    }

    gauge(closeness: SongCloseness | null, now: Instant): boolean {
        if (this.fields.closeness === closeness) {
            return false;
        }
        this.fields = { ...this.fields, closeness, updatedAt: now };
        return true;
    }

    characterize(traits: SongTraits, now: Instant): void {
        this.fields = { ...this.fields, traits, updatedAt: now };
    }

    assignIsrc(isrc: Isrc | null, now: Instant): void {
        this.fields = { ...this.fields, isrc, updatedAt: now };
    }

    annotate(metadata: SongMetadata, now: Instant): void {
        if (metadata.isInstrumental() && this.fields.lyrics !== null) {
            throw new InstrumentalHasLyrics();
        }
        this.fields = { ...this.fields, metadata, updatedAt: now };
    }

    writeLyrics(lyrics: Lyrics | null, now: Instant): void {
        if (lyrics !== null && this.fields.metadata.isInstrumental()) {
            throw new InstrumentalHasLyrics();
        }
        this.fields = { ...this.fields, lyrics, updatedAt: now };
    }

    declareToSacem(day: Day | null, today: Day, now: Instant): void {
        if (day?.isAfter(today) === true) {
            throw new DeclaredInTheFuture(day.toString());
        }
        this.fields = { ...this.fields, sacemDeclaredOn: day, updatedAt: now };
    }

    shelve(now: Instant): void {
        if (this.fields.shelvedAt === null) {
            this.fields = { ...this.fields, shelvedAt: now, updatedAt: now };
        }
    }

    unshelve(now: Instant): void {
        if (this.fields.shelvedAt !== null) {
            this.fields = { ...this.fields, shelvedAt: null, updatedAt: now };
        }
    }

    chooseFinalMaster(link: MasterCandidate | null, now: Instant): void {
        if (link !== null) {
            const target = link.target();
            if (link.kind() !== FileKind.Master || target.type !== LinkTargetType.Song || target.id !== this.fields.id) {
                throw new FinalMasterNotOfSong();
            }
        }
        this.fields = { ...this.fields, finalMasterLinkId: link === null ? null : link.id(), updatedAt: now };
    }

    recheckFinalMaster(link: MasterCandidate, now: Instant): boolean {
        if (this.fields.finalMasterLinkId !== link.id() || link.kind() === FileKind.Master) {
            return false;
        }
        this.chooseFinalMaster(null, now);
        return true;
    }

    setStageStatus(stageId: Id<'Stage'>, status: WorkStatus, now: Instant): void {
        const stage = this.stageOf(stageId);
        if (stage.status() === status) {
            return;
        }
        this.guardLyrics(stage, status);
        this.replace(stage.withStatus(status, now), now);
    }

    completeAllStages(now: Instant): void {
        const melody = this.stage(StageKey.VocalMelody);
        const order = melody === null ? this.stageList : [melody, ...this.stageList.filter((stage) => stage !== melody)];
        for (const stage of order) {
            if (stage.isOpen()) {
                this.setStageStatus(stage.id(), WorkStatus.Done, now);
            }
        }
    }

    addStage(id: Id<'Stage'>, title: string, position: number | null, now: Instant): void {
        const stage = Stage.custom(id, title, this.stageList.length);
        const at = position === null ? this.stageList.length : Math.min(Math.max(position, 0), this.stageList.length);
        const next = [...this.stageList];
        next.splice(at, 0, stage);
        this.stageList = renumber(next);
        this.touch(now);
    }

    renameStage(stageId: Id<'Stage'>, title: string | null, now: Instant): void {
        this.replace(this.stageOf(stageId).renamed(title), now);
    }

    describeStage(stageId: Id<'Stage'>, notes: string | null, now: Instant): void {
        this.replace(this.stageOf(stageId).described(notes), now);
    }

    reorderStages(stageIds: readonly Id<'Stage'>[], now: Instant): void {
        const byId = new Map(this.stageList.map((stage) => [stage.id(), stage]));
        const ordered = stageIds.flatMap((stageId) => {
            const stage = byId.get(stageId);
            return stage === undefined ? [] : [stage];
        });
        if (stageIds.length !== byId.size || new Set(stageIds).size !== stageIds.length || ordered.length !== byId.size) {
            throw new StageOrderMismatch();
        }
        this.stageList = renumber(ordered);
        this.touch(now);
    }

    removeStage(stageId: Id<'Stage'>, now: Instant): void {
        const stage = this.stageOf(stageId);
        this.stageList = renumber(this.stageList.filter((candidate) => candidate !== stage));
        this.touch(now);
    }

    private lyricsLock(): StageLock | null {
        const melody = this.stage(StageKey.VocalMelody);
        if (melody?.status() === WorkStatus.Todo) {
            return StageLock.LyricsBeforeMelody;
        }
        if (melody?.status() === WorkStatus.InProgress) {
            return StageLock.LyricsDoneBeforeMelody;
        }
        return null;
    }

    private guardLyrics(stage: Stage, status: WorkStatus): void {
        if (!stage.is(StageKey.Lyrics)) {
            return;
        }
        const lock = this.lyricsLock();
        if (lock === StageLock.LyricsBeforeMelody && (status === WorkStatus.InProgress || status === WorkStatus.Done)) {
            throw new LyricsBeforeVocalMelody();
        }
        if (lock === StageLock.LyricsDoneBeforeMelody && status === WorkStatus.Done) {
            throw new LyricsDoneBeforeVocalMelody();
        }
    }

    private stageOf(stageId: Id<'Stage'>): Stage {
        const stage = this.stageList.find((candidate) => candidate.id() === stageId);
        if (stage === undefined) {
            throw new NotFound(NotFoundSubject.Stage, stageId);
        }
        return stage;
    }

    private replace(stage: Stage, now: Instant): void {
        this.stageList = this.stageList.map((candidate) => (candidate.id() === stage.id() ? stage : candidate));
        this.touch(now);
    }

    private touch(now: Instant): void {
        this.fields = { ...this.fields, updatedAt: now };
    }

    private static normalizedTitle(raw: string): string {
        const title = Title.normalize(raw, SONG_TITLE_MAX);
        if (title === '') {
            throw new EmptySongTitle();
        }
        return title;
    }
}
