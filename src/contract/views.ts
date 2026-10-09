import type { ErrorView } from './envelope';

export type DayString = string;
export type InstantString = string;
export type Language = 'en' | 'fr';
export type Appearance = 'system' | 'light' | 'dark';
export type ReleaseType = 'single' | 'ep' | 'album';
export type Tone = 'berry' | 'honey' | 'moss' | 'fjord' | 'heather' | 'blossom' | 'lichen' | 'rust';
export type WorkStatus = 'todo' | 'in_progress' | 'done' | 'skipped';
export type FileKind =
    'folder' | 'logic_project' | 'voice_memo' | 'demo' | 'mix' | 'master' | 'stems' | 'artwork' | 'visual' | 'lyrics' | 'notes' | 'other';
export type FileType =
    'folder' | 'logic_project' | 'audio' | 'image' | 'image_other' | 'video' | 'markdown' | 'document' | 'spreadsheet' | 'midi' | 'other';
export type LinkTargetType = 'song' | 'stage' | 'release' | 'plan_step';
export type SongState = 'idea' | 'in_progress' | 'finished' | 'shelved';
export type GatedStage = 'mixing' | 'mastering';
export type StageLock = 'lyrics_before_melody' | 'lyrics_done_before_melody';
export type PlanPhase = 'production' | 'visuals' | 'distribution' | 'pitching' | 'promotion' | 'release' | 'review';
export type WarningCode =
    | 'not_friday'
    | 'type_mismatch'
    | 'durations_missing'
    | 'no_tracks'
    | 'single_too_close'
    | 'releases_too_close'
    | 'single_after_slot'
    | 'final_master_missing'
    | 'final_master_not_found'
    | 'open_stages_after_release'
    | 'isrc_to_reuse'
    | 'pitch_window_closed'
    | 'upload_too_late';

export interface CreatedView {
    id: string;
}

export interface DialogResultView {
    canceled: boolean;
    paths: string[];
}

export interface CanceledView {
    canceled: true;
}

export type BootNoticeView = { type: 'restored'; rows: number; snapshot: string | null } | { type: 'restore_failed'; error: ErrorView };

export interface SessionView {
    language: Language;
    languageSetting: Language | null;
    appearance: Appearance;
    onboarded: boolean;
    appVersion: string;
    bootNotice: BootNoticeView | null;
}

export interface SettingsView extends SessionView {
    systemLanguage: Language;
    backup: {
        enabled: boolean;
        folder: string | null;
        displayFolder: string | null;
        lastBackupAt: InstantString | null;
        lastError: string | null;
        nextFileName: string;
    };
    database: { path: string; displayPath: string; sizeBytes: number; schemaVersion: number };
    versions: { app: string; electron: string; chrome: string; node: string; sqlite: string };
    dataFolder: string;
}

export interface ReleaseRefView {
    id: string;
    title: string;
    type: ReleaseType;
    tone: Tone;
    releaseOn: DayString | null;
    out: boolean;
}

export interface SongRefView {
    id: string;
    title: string;
}

export interface WarningView {
    code: WarningCode;
    severity: 'warning' | 'info';
    params: Record<string, string | number>;
}

export interface PlanCountsView {
    total: number;
    closed: number;
    overdue: number;
    nextDeadline: DayString | null;
}

export interface ReleaseSummaryView extends ReleaseRefView {
    daysToGo: number | null;
    parent: ReleaseRefView | null;
    trackCount: number;
    singleCount: number;
    planCounts: PlanCountsView;
    coverLinkId: string | null;
    warningCount: number;
}

export interface ReleasesView {
    today: DayString;
    overdueCount: number;
    releases: ReleaseSummaryView[];
}

export interface NeededByView {
    stage: GatedStage;
    day: DayString;
    release: ReleaseRefView;
    overdue: boolean;
}

export interface FileLinkView {
    id: string;
    kind: FileKind;
    fileType: FileType;
    name: string;
    label: string | null;
    version: number | null;
    displayPath: string;
    absolutePath: string;
    root: { id: string; name: string } | null;
    relativePath: string | null;
    isDirectory: boolean;
    missing: boolean;
    sizeBytes: number | null;
    modifiedAt: InstantString | null;
    playable: boolean;
    previewable: boolean;
    openable: boolean;
    opensWith: 'default' | 'obsidian' | 'logic';
    final: boolean;
    target: { type: LinkTargetType; id: string };
    addedAt: InstantString;
}

export interface CurrentStageView {
    id: string;
    key: string | null;
    title: string | null;
    status: WorkStatus;
    position: number;
}

export interface SongSummaryView {
    id: string;
    title: string;
    state: SongState;
    released: boolean;
    progress: number;
    currentStage: CurrentStageView | null;
    stageCount: number;
    durationSeconds: number | null;
    releases: ReleaseRefView[];
    neededBy: NeededByView | null;
    hasFinalMaster: boolean;
    createdAt: InstantString;
}

export interface SongsView {
    today: DayString;
    songs: SongSummaryView[];
}

export interface StageView {
    id: string;
    key: string | null;
    title: string | null;
    position: number;
    status: WorkStatus;
    notes: string | null;
    startedAt: InstantString | null;
    completedAt: InstantString | null;
    locked: StageLock | null;
    neededBy: NeededByView | null;
    files: FileLinkView[];
}

export interface SongDetailView extends SongSummaryView {
    today: DayString;
    bpm: number | null;
    key: string | null;
    tuning: string | null;
    isrc: string | null;
    notes: string | null;
    shelvedAt: InstantString | null;
    updatedAt: InstantString;
    stages: StageView[];
    masters: FileLinkView[];
    files: FileLinkView[];
    finalMasterId: string | null;
}

export interface TrackView {
    position: number;
    song: SongSummaryView;
    single: ReleaseRefView | null;
    finalMaster: FileLinkView | null;
}

export interface GatedSongView {
    id: string;
    title: string;
    status: WorkStatus | null;
}

export type GateView =
    | { kind: 'stage'; stage: GatedStage; satisfied: boolean; songs: GatedSongView[] }
    | { kind: 'single'; rank: number; satisfied: boolean; single: ReleaseRefView | null };

export interface PlanStepView {
    id: string;
    templateKey: string | null;
    title: string | null;
    notes: string | null;
    phase: PlanPhase;
    offsetDays: number;
    deadline: DayString | null;
    pinnedOn: DayString | null;
    templateOffsetDays: number | null;
    moved: boolean;
    status: WorkStatus;
    completedAt: InstantString | null;
    overdue: boolean;
    dueSoon: boolean;
    deletable: boolean;
    gate: GateView | null;
    files: FileLinkView[];
    shoot: ShootNoteView | null;
}

export interface SharedShootView {
    release: ReleaseRefView;
    templateKey: string;
    title: string | null;
    deadline: DayString;
    daysApart: number;
    done: boolean;
    completedAt: InstantString | null;
}

export interface ShootNoteView {
    sharedWith: SharedShootView[];
    toFilm: SongRefView[] | null;
}

export interface TemplateUpdateStepView {
    templateKey: string;
    phase: PlanPhase;
    offsetDays: number;
    deadline: DayString | null;
    past: boolean;
}

export interface PlanView {
    scheduled: boolean;
    overdueCount: number;
    steps: PlanStepView[];
    templateUpdate: { steps: TemplateUpdateStepView[] } | null;
}

export interface ReusedIsrcView {
    song: SongRefView;
    isrc: string | null;
    firstRelease: ReleaseRefView;
}

export interface ReleaseDetailView extends ReleaseSummaryView {
    today: DayString;
    upc: string | null;
    notes: string | null;
    celebratedAt: InstantString | null;
    createdAt: InstantString;
    durationSeconds: number | null;
    durationsKnown: boolean;
    tracks: TrackView[];
    singles: ReleaseSummaryView[];
    nextSingleDate: DayString | null;
    nextSingleSlot: number | null;
    pitchCandidates: SongRefView[];
    reusedIsrcs: ReusedIsrcView[];
    deliveredToDistributor: boolean;
    plan: PlanView;
    files: FileLinkView[];
    warnings: WarningView[];
}

export type AgendaItemView =
    | {
          kind: 'step';
          id: string;
          release: ReleaseRefView;
          templateKey: string | null;
          title: string | null;
          phase: PlanPhase;
          deadline: DayString;
          status: WorkStatus;
          overdue: boolean;
          gate: GateView | null;
      }
    | {
          kind: 'stage';
          id: string;
          song: SongRefView;
          stage: GatedStage;
          stageStatus: WorkStatus;
          release: ReleaseRefView;
          deadline: DayString;
          overdue: boolean;
      };

export interface NextView {
    today: DayString;
    weekEnd: DayString;
    nextWeekEnd: DayString;
    horizon: DayString;
    nextRelease: ReleaseSummaryView | null;
    celebration: ReleaseRefView | null;
    overdue: AgendaItemView[];
    thisWeek: AgendaItemView[];
    nextWeek: AgendaItemView[];
    later: AgendaItemView[];
    beyondCount: number;
    unscheduled: ReleaseSummaryView[];
    focusSongs: SongSummaryView[];
}

export interface LibraryRootView {
    id: string;
    name: string;
    path: string;
    displayPath: string;
    exists: boolean;
    linkCount: number;
    missingCount: number;
}

export interface SuggestedRootView {
    name: string;
    path: string;
    displayPath: string;
}

export interface LibraryView {
    roots: LibraryRootView[];
    suggestedRoots: SuggestedRootView[];
    outsideRoots: { count: number; missing: number };
}

export type LinkSkipReason = 'already_linked' | 'not_found';

export interface LinkReportView {
    linked: FileLinkView[];
    skipped: { path: string; reason: LinkSkipReason }[];
}

export interface LocateCandidateView {
    path: string;
    displayPath: string;
    sizeBytes: number;
    modifiedAt: InstantString;
}

export interface LocateView {
    link: FileLinkView;
    candidates: LocateCandidateView[];
    truncated: boolean;
}

export type ImportClassification = 'song' | 'matched' | 'already_imported' | 'variant' | 'collection' | 'empty' | 'unreadable';

export interface ImportCandidateView {
    name: string;
    path: string;
    classification: ImportClassification;
    title: string;
    song: SongRefView | null;
    variantOf: string | null;
    songFolders: number;
    logicProject: { name: string; modifiedAt: InstantString } | null;
    bounce: { name: string; kind: FileKind; version: number | null; modifiedAt: InstantString } | null;
    selectedByDefault: boolean;
}

export interface ImportPreviewView {
    folder: string;
    displayFolder: string;
    candidates: ImportCandidateView[];
    truncated: boolean;
}

export interface ImportReportView {
    created: number;
    matched: number;
    alreadyImported: number;
    variants: number;
    skipped: number;
    linksAdded: number;
    failures: { name: string; reason: string }[];
    songIds: string[];
    linkIds: string[];
}

export type LinkSuggestionReason = 'release_folder' | 'master_name' | 'artwork_name' | 'image_in_release_folder';

export interface LinkSuggestionView {
    key: string;
    path: string;
    displayPath: string;
    kind: FileKind;
    version: number | null;
    target: { type: 'song' | 'release'; id: string; title: string };
    reason: LinkSuggestionReason;
}

export interface LinkSuggestionsView {
    root: LibraryRootView;
    suggestions: LinkSuggestionView[];
    truncated: boolean;
}

export interface BackupReportView {
    file: string;
    at: InstantString;
    pruned: number;
}

export type ExportReportView = CanceledView | { canceled: false; file: string; rows: number };

export type RestoreRequestView = CanceledView | { canceled: false };
