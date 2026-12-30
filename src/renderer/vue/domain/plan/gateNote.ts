import type { GateView, PlanStepView, PostKind, ReleaseDetailView, StatSource, WorkStatus } from '../../../../contract/views';
import { latestDay } from '../stats/release';
import { isShootKey, type ShootKey } from './shoots';

export interface StepNoteFormat {
    list(names: readonly string[]): string;
    dayYear(day: string): string;
    day(day: string): string;
    stepTitle(step: { title: string | null; templateKey: string | null }): string;
    shootName(templateKey: ShootKey): string;
    localDay(instant: string): string;
    kindName(kind: PostKind): string;
}

export type StepNoteAction =
    | { kind: 'change_release_date' }
    | { kind: 'mark_single' }
    | { kind: 'open_release'; id: string }
    | { kind: 'open_song'; id: string }
    | { kind: 'copy_isrc'; isrc: string }
    | { kind: 'open_post'; key: string }
    | { kind: 'review_songs' };

export interface StepNote {
    key: string;
    params: Record<string, string | number>;
    count: number | null;
    action: StepNoteAction | null;
}

export type NoteSource = Pick<ReleaseDetailView, 'trackCount' | 'pitchCandidates' | 'reusedIsrcs'>;

type StageGate = Extract<GateView, { kind: 'stage' }>;
type SingleGate = Extract<GateView, { kind: 'single' }>;

const PITCH_STEP = 'spotify_pitch';
const ISRC_STEPS: readonly string[] = ['metadata_ready', 'distribution_submitted'];

const isClosed = (status: WorkStatus | null): boolean => status === null || status === 'done' || status === 'skipped';

const note = (
    key: string,
    params: Record<string, string | number> = {},
    count: number | null = null,
    action: StepNoteAction | null = null,
): StepNote => ({
    key,
    params,
    count,
    action,
});

function stageGateNotes(step: PlanStepView, gate: StageGate, format: StepNoteFormat): StepNote[] {
    if (gate.songs.length === 0) {
        return [note('plan.gate.noTracks')];
    }
    const open = gate.songs.filter((song) => !isClosed(song.status));
    if (open.length === 0) {
        return [];
    }
    const key = gate.stage === 'mixing' ? 'plan.gate.notMixed' : 'plan.gate.noMaster';
    const action: StepNoteAction | null = step.overdue ? { kind: 'change_release_date' } : null;
    return [note(key, { songs: format.list(open.map((song) => song.title)) }, open.length, action)];
}

function singleGateNotes(gate: SingleGate, format: StepNoteFormat): StepNote[] {
    const single = gate.single;
    const day = single?.releaseOn ?? null;
    if (single === null || day === null) {
        return [note('plan.gate.noSingle', {}, null, { kind: 'mark_single' })];
    }
    const key = single.out ? 'plan.gate.singleOut' : 'plan.gate.singleOn';
    return [note(key, { single: single.title, dayYear: format.dayYear(day) }, null, { kind: 'open_release', id: single.id })];
}

function pitchNotes(release: NoteSource, format: StepNoteFormat): StepNote[] {
    const candidates = release.pitchCandidates;
    if (release.trackCount === 0) {
        return [];
    }
    if (candidates.length === 0) {
        return [note('plan.pitch.none')];
    }
    if (candidates.length === release.trackCount && candidates.length > 1) {
        return [note('plan.pitch.all', { n: candidates.length })];
    }
    return [note('plan.pitch.some', { songs: format.list(candidates.map((song) => song.title)) })];
}

function isrcNotes(release: NoteSource): StepNote[] {
    return release.reusedIsrcs.map(({ song, isrc }) =>
        isrc === null
            ? note('plan.isrc.missing', { song: song.title }, null, { kind: 'open_song', id: song.id })
            : note('plan.isrc.reuse', { song: song.title, isrc }, null, { kind: 'copy_isrc', isrc }),
    );
}

function shootName(other: { title: string | null; templateKey: string }, format: StepNoteFormat): string {
    return other.title === null && isShootKey(other.templateKey) ? format.shootName(other.templateKey) : format.stepTitle(other);
}

export function shootNotes(step: Pick<PlanStepView, 'shoot' | 'notes'>, format: StepNoteFormat): StepNote[] {
    const shoot = step.shoot;
    if (shoot === null || step.notes !== null) {
        return [];
    }
    const shared = shoot.sharedWith.map((other) => {
        const name = shootName(other, format);
        if (other.done) {
            const day = other.completedAt === null ? other.deadline : format.localDay(other.completedAt);
            return note('plan.shoot.sharedDone', { release: other.release.title, step: name, day: format.day(day) });
        }
        return other.daysApart === 0
            ? note('plan.shoot.sameDay', { release: other.release.title, step: name })
            : note('plan.shoot.shared', { release: other.release.title, step: name, n: other.daysApart }, other.daysApart);
    });
    const toFilm = shoot.toFilm;
    if (toFilm === null) {
        return shared;
    }
    const filming =
        toFilm.length === 0
            ? note('plan.shoot.allFilmed')
            : note('plan.shoot.toFilm', { songs: format.list(toFilm.map((song) => song.title)) });
    return [...shared, filming];
}

function videoNotes(step: PlanStepView, format: StepNoteFormat): StepNote[] {
    if (step.notes !== null) {
        return [];
    }
    if (step.videoMissing !== null) {
        return [note(step.videoMissing === 'no_tracks' ? 'plan.video.noTracks' : 'plan.video.noDate')];
    }
    const video = step.video;
    if (video === null) {
        return [];
    }
    const planned = note('plan.video.planned', { kind: format.kindName(video.kind), song: video.song.title }, null, {
        kind: 'open_post',
        key: `s:${step.id}`,
    });
    const week = video.inReleaseWeekOf;
    return week === null ? [planned] : [planned, note('plan.video.inReleaseWeek', { release: week.title })];
}

export function stepNotes(step: PlanStepView, release: NoteSource, format: StepNoteFormat): StepNote[] {
    if (step.shoot !== null) {
        return shootNotes(step, format);
    }
    if (step.video !== null || step.videoMissing !== null) {
        return videoNotes(step, format);
    }
    if (step.gate?.kind === 'stage') {
        return stageGateNotes(step, step.gate, format);
    }
    if (step.gate?.kind === 'single') {
        return singleGateNotes(step.gate, format);
    }
    if (step.templateKey === PITCH_STEP) {
        return pitchNotes(release, format);
    }
    if (step.templateKey !== null && ISRC_STEPS.includes(step.templateKey)) {
        return isrcNotes(release);
    }
    return [];
}

export function gateCount(gate: GateView | null): StepNote | null {
    if (gate?.kind !== 'stage' || gate.songs.length === 0) {
        return null;
    }
    const done = gate.songs.filter((song) => isClosed(song.status)).length;
    const key = gate.stage === 'mixing' ? 'plan.gate.mixed' : 'plan.gate.mastered';
    return note(key, { done, total: gate.songs.length });
}

export function automaticNote(gate: GateView | null): StepNote | null {
    if (gate === null) {
        return null;
    }
    return note(gate.kind === 'single' ? 'plan.gate.auto.single' : `plan.gate.auto.${gate.stage}`);
}

export interface ReviewNoteFormat {
    list(names: readonly string[]): string;
    day(day: string): string;
    coverage(source: StatSource, day: string): string;
}

export function reviewNotes(
    step: Pick<PlanStepView, 'review'>,
    release: Pick<ReleaseDetailView, 'results'>,
    format: ReviewNoteFormat,
): StepNote[] {
    if (!step.review) {
        return [];
    }
    const days = latestDay(release.results);
    if (days.length === 0) {
        return [note('stats.plan.reviewNone', {}, null, { kind: 'review_songs' })];
    }
    const coverage = format.list(days.map((entry) => format.coverage(entry.source, format.day(entry.day))));
    return [note('stats.plan.review', { coverage }, null, { kind: 'review_songs' })];
}

export function clipCount(step: Pick<PlanStepView, 'clips'>): StepNote | null {
    const clips = step.clips;
    return clips === null ? null : note('footage.plan.clips', { n: clips.count, ready: clips.ready }, clips.count);
}
