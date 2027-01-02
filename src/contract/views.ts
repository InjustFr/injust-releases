import type { ErrorView } from './envelope';

export type DayString = string;
export type InstantString = string;
export type Language = 'en' | 'fr';
export type Appearance = 'system' | 'light' | 'dark';
export type ReleaseType = 'single' | 'ep' | 'album';
export type Tone = 'berry' | 'honey' | 'moss' | 'fjord' | 'heather' | 'blossom' | 'lichen' | 'rust';
export type WorkStatus = 'todo' | 'in_progress' | 'done' | 'skipped';
export type VideoProgress = 'unshot' | 'shot' | 'cut';
export type FileKind =
    'folder' | 'logic_project' | 'voice_memo' | 'demo' | 'mix' | 'master' | 'stems' | 'artwork' | 'visual' | 'lyrics' | 'notes' | 'other';
export type FileType =
    'folder' | 'logic_project' | 'audio' | 'image' | 'image_other' | 'video' | 'markdown' | 'document' | 'spreadsheet' | 'midi' | 'other';
export type LinkTargetType = 'song' | 'stage' | 'release' | 'plan_step' | 'shoot';
export type SongState = 'idea' | 'in_progress' | 'finished' | 'shelved';
export type SongTake = 'like' | 'unsure' | 'dislike';
export type SongCloseness = 'rough' | 'getting_there' | 'nearly_there';
export type GatedStage = 'mixing' | 'mastering';
export type StageLock = 'lyrics_before_melody' | 'lyrics_done_before_melody';
export type PlanPhase = 'production' | 'visuals' | 'distribution' | 'pitching' | 'promotion' | 'release' | 'review';
export type PostKind =
    | 'cover_reveal'
    | 'teaser_snippet'
    | 'presave_push'
    | 'countdown'
    | 'song_story'
    | 'studio_bts'
    | 'layer_breakdown'
    | 'guitar_playthrough'
    | 'bass_playthrough'
    | 'vocal_take'
    | 'tone_clip'
    | 'gear_setup'
    | 'audio_snippet'
    | 'mood_broll'
    | 'lyric_clip'
    | 'out_now'
    | 'tracklist_montage'
    | 'performance'
    | 'stripped_version'
    | 'how_to_play'
    | 'blooper'
    | 'reaction_stitch'
    | 'milestone';
export type Platform = 'instagram' | 'tiktok' | 'youtube_shorts';
export type PostOrigin = 'rhythm' | 'week' | 'step' | 'episode' | 'added';
export type SeriesState = 'pilot' | 'active' | 'paused' | 'ended';
export type PromotionPhase = 'pre' | 'fresh' | 'settling' | 'catalogue';
export type PromotionState = 'none' | 'waiting' | 'active' | 'stopped';
export type FootageSource = 'video_shoot' | 'post_release_shoot' | 'studio' | 'screen' | 'photo' | 'art' | 'day';
export type WeekMoment = 'eve' | 'morning' | 'midday' | 'evening' | 'day_after';
export type VideoMissing = 'no_tracks' | 'no_date';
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
    publishing: PublishingSettingsView;
    taskSharing: TaskSharingView;
    statsConnections: StatsConnectionView[];
    artist: ArtistView;
    versions: { app: string; electron: string; chrome: string; node: string; sqlite: string };
    dataFolder: string;
}

export type SignInPlatform = 'youtube_shorts' | 'tiktok';
export type ConnectablePlatform = 'instagram' | SignInPlatform;

export interface StatsConnectionView {
    platform: ConnectablePlatform;
    waiting: boolean;
    signInError: 'refused' | 'timeout' | 'client' | 'permission' | 'api_off' | 'no_channel' | 'browser' | 'unreachable' | null;
    state: 'disconnected' | 'connected' | 'needs_token';
    lastUpdateAt: InstantString | null;
    error: 'offline' | 'refused' | 'limit' | 'incomplete' | null;
    reels: number | null;
    running: boolean;
}

export type JournalIssue = 'unreadable' | 'unknown_format' | 'newer_version' | 'other_instance';

export type TaskTargetName = 'super_productivity' | 'mossydew';

export interface TaskSharingView {
    enabled: boolean;
    target: TaskTargetName;
    mossydewUrl: string | null;
    tokenStored: boolean;
    pluginAvailable: boolean;
    feedFile: string;
    lastFeedAt: InstantString | null;
    lastSeenAt: InstantString | null;
    lastAppliedAt: InstantString | null;
    lastAppliedCount: number;
    refusals: { at: InstantString; title: string; error: ErrorView }[];
    lastError: string | null;
    journalIssue: JournalIssue | null;
}

export interface SavedPluginView {
    canceled: false;
    file: string;
}

export interface PublishingSettingsView {
    everyDays: number;
    dayBefore: number;
    releaseDay: number;
    dayAfter: number;
    platforms: Platform[];
    shootBatch: number;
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
    take: SongTake | null;
    closeness: SongCloseness | null;
    notesStart: string | null;
    createdAt: InstantString;
}

export interface VideoViewsView {
    source: StatSource;
    views: number;
}

export interface ListedSongView extends SongSummaryView {
    videoViews: VideoViewsView[] | null;
}

export interface SongsView {
    today: DayString;
    songs: ListedSongView[];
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
    promotion: PromotedSongView;
    posts: PostView[];
    results: SongResultsView | null;
    metadata: SongMetadataView;
    lyrics: string | null;
    credits: SongCreditsView;
    sacemDeclaredOn: DayString | null;
    footage: ClipCountView | null;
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
    video: StepVideoView | null;
    videoMissing: VideoMissing | null;
    review: boolean;
    clips: ClipCountView | null;
}

export interface StepVideoView {
    kind: PostKind;
    song: SongRefView;
    inReleaseWeekOf: ReleaseRefView | null;
    clips: ClipRefView[];
    stockLeft: number | null;
    clipNote: ClipNote | null;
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
    results: ReleaseResultsView | null;
    sheet: SheetCountsView;
    genres: { primary: string | null; secondary: string | null };
    artistName: string | null;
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
          video: Omit<StepVideoView, 'inReleaseWeekOf'> | null;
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
      }
    | { kind: 'post'; post: PostView };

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
    videosToday: number;
    pilotsDue: SeriesRefView[];
}

export interface PostView {
    key: string;
    origin: PostOrigin;
    day: DayString;
    moment: WeekMoment | null;
    kind: PostKind | null;
    title: string | null;
    notes: string | null;
    song: SongRefView | null;
    release: ReleaseRefView | null;
    step: { id: string; templateKey: string; releaseId: string } | null;
    status: WorkStatus;
    completedAt: InstantString | null;
    progress: VideoProgress;
    missed: boolean;
    late: boolean;
    footage: { source: FootageSource; from: DayString } | null;
    inReleaseWeekOf: ReleaseRefView | null;
    deletable: boolean;
    clips: ClipRefView[];
    stockLeft: number | null;
    clipNote: ClipNote | null;
    series: PostSeriesView | null;
}

export interface SeriesRefView {
    id: string;
    name: string;
}

export interface PostSeriesView {
    id: string;
    name: string;
    number: number | null;
    severalVideos: boolean;
}

export interface SeriesNextView {
    kind: PostKind | null;
    key: string;
    day: DayString;
    number: number | null;
    progress: VideoProgress;
}

export interface SeriesPilotView {
    made: number;
    decisionDue: boolean;
    keepOn: DayString | null;
}

export interface SeriesVideoView {
    day: number;
    kind: PostKind | null;
}

export interface SeriesView {
    id: string;
    name: string;
    premise: string | null;
    rules: string | null;
    videos: SeriesVideoView[];
    videosPerShoot: number;
    state: SeriesState;
    feedsRhythm: boolean;
    everyDays: number;
    firstOn: DayString | null;
    next: SeriesNextView | null;
    published: number;
    readyAhead: number;
    pilot: SeriesPilotView | null;
    deletable: boolean;
}

export interface SeriesListView {
    today: DayString;
    rhythmEveryDays: number;
    rhythmSeries: SeriesRefView | null;
    series: SeriesView[];
}

export interface SeriesDayView extends Pick<PostDayView, 'key'> {
    day: DayString | null;
    covers: DayString | null;
    from: DayString | null;
}

export interface SeriesChangeView extends SeriesListView {
    days: SeriesDayView[];
}

export interface SeriesEpisodesView {
    series: SeriesView;
    upcoming: PostView[];
    past: PostView[];
}

export interface PromotedSongView {
    song: SongRefView;
    state: PromotionState;
    since: DayString | null;
    stopsOn: DayString | null;
    joinsOn: DayString | null;
    joinsWith: ReleaseRefView | null;
    stoppedOn: DayString | null;
    backOn: DayString | null;
    backWith: ReleaseRefView | null;
    phase: PromotionPhase | null;
    outSince: DayString | null;
    lastPost: DayString | null;
    nextPost: PostView | null;
}

export interface ShootView {
    step: { id: string; templateKey: string; title: string | null; deadline: DayString | null; status: WorkStatus; late: boolean };
    release: ReleaseRefView;
    sharedWith: SharedShootView[];
    toFilm: SongRefView[] | null;
    clips: ClipCountView | null;
}

export interface PostStateView {
    day: DayString;
    status: WorkStatus;
}

export interface PostDayView {
    key: string;
    day: DayString;
    left: PostStateView;
    blankAsOf: string | null;
}

export interface SeriesFirstDayView {
    id: string;
    firstOn: DayString | null;
    kept: PostDayView[];
}

export interface PostChangeView extends PublishingView {
    key: string | null;
    left: PostStateView | null;
    days: PostDayView[];
    series: SeriesFirstDayView | null;
}

export interface PublishingView {
    today: DayString;
    weekEnd: DayString;
    nextWeekEnd: DayString;
    horizon: DayString;
    settings: PublishingSettingsView;
    late: PostView[];
    missed: PostView[];
    posts: PostView[];
    songs: PromotedSongView[];
    stopped: PromotedSongView[];
    shoots: ShootView[];
    nextShoots: NextShootView[];
    releaseDays: { day: DayString; releases: ReleaseRefView[] }[];
}

export interface NextShootView {
    series: SeriesRefView | null;
    keys: string[];
    day: DayString;
    videos: { song: SongRefView | null; title: string | null; count: number }[];
}

export interface ShootPreviewView {
    day: DayString;
    size: number;
    videos: PostView[];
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

export type StatSource = 'spotify' | 'instagram' | 'tiktok' | 'youtube_shorts';
export type StatPeriod = '7day' | '28day' | '12months' | 'all' | 'unknown';
export type StatMatch = 'auto' | 'alias' | 'manual' | 'none' | 'ignored' | 'not_video';
export type StatMetricKey =
    | 'views'
    | 'reach'
    | 'likes'
    | 'comments'
    | 'shares'
    | 'saves'
    | 'follows'
    | 'streams'
    | 'listeners'
    | 'monthly_listeners'
    | 'followers'
    | 'playlist_adds'
    | 'watch_hours'
    | 'subscribers'
    | 'profile_views';
export type StatMetricsView = Partial<Record<StatMetricKey, number | null>>;

export interface StatsImportPreviewFileView {
    path: string;
    entry: string | null;
    name: string;
    format: string | null;
    setAside: boolean;
    refusal: ErrorView | null;
    encodingNote: 'western' | null;
    dayFirst: boolean;
    unreadableValues: number;
    asOf: DayString;
    period: StatPeriod | null;
    needsSong: boolean;
    songGuess: string | null;
    counts: { rows: number; new: number; updated: number; unchanged: number; unmatched: number; notVideo: number };
    alreadyImportedOn: InstantString | null;
}

export interface StatsImportPreviewView {
    files: StatsImportPreviewFileView[];
    songs: SongRefView[];
}

export interface StatsImportReportView {
    importIds: string[];
    files: number;
    rows: number;
    unmatched: number;
    postedNotTicked: number;
}

export interface StatImportView {
    id: string;
    format: string;
    source: StatSource;
    name: string;
    entry: string | null;
    asOf: DayString;
    period: StatPeriod | null;
    rows: number;
    importedAt: InstantString;
    song: SongRefView | null;
    setAside: boolean;
}

export interface StatRowView {
    id: string;
    source: StatSource;
    day: DayString | null;
    label: string | null;
    isVideo: boolean;
    metrics: StatMetricsView;
    asOf: DayString;
    match: StatMatch;
    song: SongRefView | null;
    post: PostView | null;
    suggestions: { songs: SongRefView[]; posts: PostView[] };
}

export interface PlatformFiguresView {
    source: StatSource;
    posts: number;
    metrics: StatMetricsView;
    asOf: DayString | null;
}

export interface SpotifySongFiguresView {
    period: StatPeriod;
    metrics: StatMetricsView;
    asOf: DayString;
    twice: boolean;
}

export interface SongResultsView {
    platforms: PlatformFiguresView[];
    spotify: SpotifySongFiguresView[];
    posts: { post: PostView; figures: PlatformFiguresView[] }[];
    songOnly: number;
}

export interface ReleaseResultsView {
    spotify: {
        period: StatPeriod;
        metrics: StatMetricsView;
        asOf: DayString;
        sharedSongs: { song: SongRefView; release: ReleaseRefView }[];
    }[];
    window: { streams: number | null; followersGained: number | null; from: DayString; to: DayString; covered: boolean } | null;
    platforms: PlatformFiguresView[];
}

export interface StatRateView {
    rate: number | null;
    videos: number;
}

export interface StatMedianView {
    median: number | null;
    videos: number;
}

export interface StatSummaryView {
    videos: number;
    views: StatMedianView;
    engagement: StatRateView;
    sharesPer100: StatRateView | null;
}

export interface StatChangeView {
    now: number | null;
    previous: number | null;
}

export interface StatOverviewView {
    social: { source: StatSource; asOf: DayString; now: StatSummaryView; previous: StatSummaryView }[];
    spotify: {
        asOf: DayString;
        streams: StatChangeView & { nowDays: number; previousDays: number };
        monthlyListeners: StatChangeView;
        followers: StatChangeView;
    } | null;
}

export interface StatMonthView {
    month: string;
    videos: number;
    median: number | null;
    views: number[];
}

export interface StatTotalView {
    total: number | null;
    videos: number;
}

export interface StatCombinedView {
    videos: number;
    views: StatTotalView;
    median: number | null;
    interactions: StatTotalView;
    engagement: StatRateView;
}

export interface StatAllMonthView {
    month: string;
    total: StatCombinedView;
    parts: (StatCombinedView & { source: StatSource })[];
}

export interface StatAllView {
    platforms: { source: StatSource; asOf: DayString }[];
    now: StatCombinedView;
    previous: StatCombinedView;
    months: StatAllMonthView[];
}

export interface StatDayView {
    day: DayString;
    streams: number | null;
    monthlyListeners: number | null;
    followers: number | null;
}

export interface StatProgressionView {
    months: { source: StatSource; asOf: DayString; months: StatMonthView[] }[];
    spotify: { asOf: DayString; days: StatDayView[]; releases: { day: DayString; title: string }[] } | null;
}

export interface StatGroupRowView extends StatSummaryView {
    id: string | null;
    name: string | null;
    best: { day: DayString | null; views: number; song: string | null } | null;
    recent: StatMedianView;
    previous: StatMedianView;
}

export interface StatGroupTableView {
    source: StatSource;
    asOf: DayString;
    rows: StatGroupRowView[];
}

export interface StatVideoView {
    id: string;
    source: StatSource;
    day: DayString | null;
    song: SongRefView | null;
    series: { id: string; name: string } | null;
    engagement: number | null;
    sharesPer100: number | null;
    metrics: StatMetricsView;
}

export interface StatsView {
    today: DayString;
    imports: StatImportView[];
    connections: StatsConnectionView[];
    unmatched: StatRowView[];
    unmatchedCount: number;
    ignoredCount: number;
    notVideoCount: number;
    postedNotTicked: { post: PostView; source: StatSource; day: DayString }[];
    all: StatAllView | null;
    overview: StatOverviewView;
    progression: StatProgressionView;
    bySeries: StatGroupTableView[];
    bySong: StatGroupTableView[];
    videos: StatVideoView[];
    byKind: StatGroupTableView[];
    spotifySongs: { song: SongRefView | null; label: string; periods: SpotifySongFiguresView[] }[];
    coverage: { source: StatSource; from: DayString | null; to: DayString | null }[];
}

export interface PromotionReviewView {
    release: ReleaseRefView;
    day: DayString;
    reviewStep: { stepId: string; status: WorkStatus } | null;
    songs: { song: SongRefView; promotion: PromotedSongView; results: SongResultsView }[];
    coverage: { source: StatSource; covers: boolean; asOf: DayString | null }[];
}

export type CreditRole = 'producer' | 'performer' | 'featured' | 'mixing_engineer' | 'mastering_engineer';
export type SheetFieldState = 'ok' | 'missing' | 'empty';
export type SheetCheckLevel = 'note' | 'file';
export type SheetEditTarget =
    | { type: 'settings-artist' }
    | { type: 'edit-release'; field: 'title' | 'upc' }
    | { type: 'release-date' }
    | { type: 'genres' }
    | { type: 'tracklist' }
    | { type: 'files-tab' }
    | { type: 'song-details'; songId: string; field: 'title' | 'isrc' | 'duration' }
    | { type: 'release-info'; songId: string; field: string }
    | { type: 'credits'; songId: string }
    | { type: 'contributor'; contributorId: string }
    | { type: 'lyrics'; songId: string }
    | { type: 'song-files'; songId: string };

export interface SheetCheckView {
    key: string;
    level: SheetCheckLevel;
    params: Record<string, string | number>;
}

export type SheetValue =
    | { type: 'text'; text: string }
    | { type: 'day'; day: DayString }
    | { type: 'duration'; seconds: number }
    | { type: 'boolean'; value: boolean }
    | { type: 'language'; code: string }
    | { type: 'count'; n: number }
    | { type: 'share'; bp: number }
    | { type: 'file'; name: string; facts: string | null }
    | { type: 'lines'; text: string }
    | { type: 'none' };

export interface SheetFieldView {
    key: string;
    value: SheetValue;
    copy: string | null;
    state: SheetFieldState;
    checks: SheetCheckView[];
    edit: SheetEditTarget | null;
    subject: { contributorId: string } | null;
}

export interface SheetCountsView {
    toFill: number;
    checks: number;
    worksToDeclare: number;
}

export interface ReleaseSheetView {
    release: ReleaseRefView;
    distrokid: { fields: SheetFieldView[]; tracks: { position: number; song: SongRefView; fields: SheetFieldView[] }[] };
    sacem: {
        works: { song: SongRefView; fields: SheetFieldView[] }[];
        declared: { song: SongRefView; on: DayString; iswc: string | null }[];
        stepToTick: { stepId: string; title: string | null } | null;
    };
    counts: SheetCountsView;
}

export interface SavedSheetView {
    canceled: false;
    file: string;
}

export interface ArtistView {
    artistName: string | null;
    labelName: string | null;
}

export interface ContributorView {
    id: string;
    creditedName: string;
    legalName: string | null;
    isSelf: boolean;
    sacemMember: boolean;
    ipi: string | null;
    coad: string | null;
    songs: number;
}

export interface ContributorsView {
    contributors: ContributorView[];
    created: string | null;
}

export interface SongMetadataView {
    versionLabel: string | null;
    language: string | null;
    explicit: boolean | null;
    instrumental: boolean;
    previewStartSeconds: number | null;
    iswc: string | null;
    publisher: string | null;
    followPhono: boolean;
}

export interface SongCreditsView {
    writers: { contributor: ContributorView; lyrics: boolean; music: boolean; shareBp: number | null }[];
    credits: { contributor: ContributorView; role: CreditRole; instrument: string | null }[];
}

export type ClipState = 'ready' | 'picked' | 'used' | 'unsorted';
export type ClipSource = 'video_shoot' | 'post_release_shoot' | 'photo' | 'studio' | 'other';
export type ClipOrientation = 'vertical' | 'horizontal' | 'square';
export type ClipNote = 'pick' | 'none_left' | 'which';

export interface ClipCountView {
    count: number;
    ready: number;
}

export interface ClipRefView {
    linkId: string;
    name: string;
    missing: boolean;
}

export interface ClipProbeView {
    seconds: number | null;
    orientation: ClipOrientation | null;
}

export interface ClipView {
    link: FileLinkView;
    song: SongRefView | null;
    kind: PostKind | null;
    source: ClipSource;
    seriesId: string | null;
    origin:
        | { release: ReleaseRefView; step: { id: string; title: string | null; templateKey: string | null } }
        | { song: SongRefView }
        | { shoot: { id: string; day: DayString } }
        | null;
    readyOn: DayString;
    state: ClipState;
    pickedFor: { key: string; day: DayString; kind: PostKind | null; song: SongRefView | null; status: WorkStatus } | null;
    usedOn: DayString | null;
    usedByHand: boolean;
    probe: ClipProbeView | null;
}

export interface FootageStockView {
    song: SongRefView;
    kinds: { kind: PostKind; ready: number; picked: number; used: number }[];
}

export interface FootageShootView {
    release: ReleaseRefView;
    step: { id: string; templateKey: string; title: string | null; status: WorkStatus; doneOn: DayString | null };
    folder: { linkId: string; name: string; path: string; missing: boolean } | null;
    clips: number;
    ready: number;
}

export interface BatchShootView {
    id: string;
    day: DayString;
    series: SeriesRefView | null;
    videos: number;
    posted: number;
    cut: number;
    toCut: number;
    songs: { song: SongRefView; count: number }[];
    folder: { linkId: string; name: string; path: string; missing: boolean } | null;
    clips: number;
    withSong: number;
}

export interface FootageView {
    today: DayString;
    clips: ClipView[];
    stock: FootageStockView[];
    shoots: FootageShootView[];
    batchShoots: BatchShootView[];
}

export interface ClipImportRowView {
    path: string;
    folder: string;
    size: number;
    probe: ClipProbeView | null;
    guess: { songId: string | null; kind: PostKind | null };
    state: 'new' | 'in_library';
    inLibraryAs: { target: string; shoot: DayString | null } | null;
}

export interface ClipImportPreviewView {
    folder: string;
    displayFolder: string;
    target: { type: 'step' | 'song' | 'shoot' | 'day'; id: string; label: string };
    songs: SongRefView[];
    rows: ClipImportRowView[];
    truncated: boolean;
    folderLinked: boolean;
}

export type ClipSkipReason = 'gone' | 'already_clip' | 'not_video';

export interface ClipImportReportView {
    imported: number;
    inLibrary: number;
    skipped: { path: string; reason: ClipSkipReason }[];
    linkIds: string[];
}
