import type {
    Appearance,
    ClipImportPreviewView,
    ClipImportReportView,
    FootageView,
    BackupReportView,
    ContributorsView,
    CreatedView,
    CreditRole,
    DayString,
    DialogResultView,
    ExportReportView,
    FileKind,
    ImportPreviewView,
    ImportReportView,
    FileLinkView,
    Language,
    LibraryView,
    LinkReportView,
    LinkSuggestionsView,
    LinkTargetType,
    LocateView,
    NextView,
    Platform,
    PlanPhase,
    PostChangeView,
    PostDayView,
    PostStateView,
    PostKind,
    PromotionReviewView,
    PublishingView,
    ReleaseDetailView,
    ReleaseSheetView,
    ReleasesView,
    ReleaseType,
    RestoreRequestView,
    SeriesEpisodesView,
    SeriesFirstDayView,
    SeriesChangeView,
    SeriesDayView,
    SeriesListView,
    SeriesState,
    SavedPluginView,
    SavedSheetView,
    SessionView,
    SettingsView,
    ShootPreviewView,
    SongCloseness,
    SongDetailView,
    SongTake,
    SongsView,
    StatPeriod,
    SignInPlatform,
    StatsConnectionView,
    ConnectablePlatform,
    StatsImportPreviewView,
    StatsImportReportView,
    StatsView,
    TaskTargetName,
    Tone,
    VideoProgress,
    WorkStatus,
} from './views';

export type ChannelKind = 'query' | 'scan' | 'command' | 'action';

export type Licence = 'electron' | 'chromium';

export type CatchUpStatus = 'done' | 'skipped';

export type ChoosePathsPurpose =
    'link-files' | 'logic-project' | 'folder' | 'relink' | 'library-root' | 'import-folder' | 'stats-files' | 'footage-folder';

export type ClipTargetRequest = { type: 'step' | 'song' | 'shoot'; id: string } | { type: 'day'; id: string; seriesId: string | null };

export interface ClipImportFileRequest {
    path: string;
    songId: string | null;
    kind: PostKind | null;
}

export interface LinkTargetRequest {
    type: LinkTargetType;
    id: string;
}

export interface AcceptedSuggestionRequest {
    path: string;
    kind: FileKind;
    version: number | null;
    target: { type: 'song' | 'release'; id: string };
}

export interface StatsImportFileRequest {
    path: string;
    entry: string | null;
    asOf: DayString;
    period: StatPeriod | null;
    songId: string | null;
}

export type StatMatchTarget = { type: 'song'; songId: string } | { type: 'post'; key: string } | { type: 'ignore' };

export const ROW_MENU_IDS = [
    'separator',
    'open',
    'open-release',
    'open-in-plan',
    'open-song',
    'open-single',
    'open-file',
    'show-in-finder',
    'show-folder',
    'copy-path',
    'set-release-date',
    'change-release-date',
    'edit-release',
    'change-type',
    'attach-single',
    'detach-single',
    'restore-template',
    'delete-release',
    'mark-in-progress',
    'mark-done',
    'mark-todo',
    'skip',
    'reopen',
    'edit-step',
    'move-step',
    'pin-step',
    'unpin-step',
    'delete-step',
    'link-files',
    'rename',
    'remove-stage',
    'mark-single',
    'remove-track',
    'add-to-release',
    'make-single',
    'take-like',
    'take-unsure',
    'take-dislike',
    'take-clear',
    'closeness-rough',
    'closeness-getting-there',
    'closeness-nearly-there',
    'closeness-clear',
    'shelve-song',
    'unshelve-song',
    'delete-song',
    'edit-song',
    'link-logic-project',
    'link-folder',
    'complete-stages',
    'play',
    'play-as-b',
    'compare',
    'mark-final',
    'use-as-artwork',
    'attach-stage',
    'attach-song',
    'change-kind',
    'set-version',
    'locate',
    'add-folder-to-library',
    'change-location',
    'remove-root',
    'unlink',
    'edit-post',
    'move-post',
    'swap-post',
    'replace-series',
    'skip-post',
    'reopen-post',
    'post-in-progress',
    'mark-shot',
    'mark-cut',
    'mark-unshot',
    'mark-uncut',
    'delete-post',
    'open-in-publishing',
    'promote',
    'promote-now',
    'promote-again',
    'stop-promoting',
    'stop-promoting-on',
    'keep-promoting',
    'match-row-song',
    'match-row-post',
    'ignore-row',
    'unmatch-row',
    'remove-import',
    'review-songs',
    'copy-field',
    'edit-field',
    'pick-clip',
    'unpick-clip',
    'open-clip',
    'quick-look',
    'tag-clip',
    'mark-clip-used',
    'mark-clip-unused',
    'import-clips',
    'open-sheet',
    'edit-genres',
    'edit-release-info',
    'edit-credits',
    'mark-declared',
    'edit-contributor',
    'delete-contributor',
    'edit-series',
    'add-episode',
    'show-episodes',
    'keep-series',
    'pause-series',
    'resume-series',
    'end-series',
    'start-series-again',
    'feed-rhythm',
    'delete-series',
] as const;

export type RowMenuId = (typeof ROW_MENU_IDS)[number];

export const CONTEXT_MENU_MAX_ITEMS = 24;
export const CONTEXT_MENU_LABEL_MAX = 80;

export interface ContextMenuItemRequest {
    id: RowMenuId;
    label: string;
    enabled: boolean;
    separator: boolean;
}

export interface ChannelMap {
    'show-session': { request: Record<string, never>; response: SessionView };
    'show-settings': { request: Record<string, never>; response: SettingsView };
    'choose-language': { request: { language: Language | null }; response: SessionView };
    'choose-appearance': { request: { appearance: Appearance }; response: SessionView };
    'complete-onboarding': { request: Record<string, never>; response: SessionView };
    'list-releases': { request: Record<string, never>; response: ReleasesView };
    'show-release': { request: { id: string }; response: ReleaseDetailView };
    'create-release': {
        request: { title: string; type: ReleaseType; releaseOn: DayString | null; tone: Tone | null };
        response: CreatedView;
    };
    'edit-release': {
        request: { id: string; title: string; upc: string | null; notes: string | null; tone: Tone };
        response: ReleaseDetailView;
    };
    'reschedule-release': { request: { id: string; releaseOn: DayString | null; shiftSingles: boolean }; response: ReleaseDetailView };
    'change-release-type': { request: { id: string; type: ReleaseType }; response: ReleaseDetailView };
    'delete-release': { request: { id: string }; response: null };
    'add-track': { request: { releaseId: string; songId: string; position?: number | null }; response: ReleaseDetailView };
    'add-new-song-to-release': { request: { releaseId: string; title: string }; response: ReleaseDetailView };
    'remove-track': { request: { releaseId: string; songId: string }; response: ReleaseDetailView };
    'reorder-tracks': { request: { releaseId: string; songIds: string[] }; response: ReleaseDetailView };
    'promote-track-to-single': { request: { releaseId: string; songId: string; releaseOn: DayString | null }; response: CreatedView };
    'make-single-from-song': { request: { songId: string; title: string; releaseOn: DayString | null }; response: CreatedView };
    'attach-single': { request: { id: string; parentId: string }; response: ReleaseDetailView };
    'detach-single': { request: { id: string }; response: ReleaseDetailView };
    'choose-cover': { request: { releaseId: string; linkId: string | null }; response: ReleaseDetailView };
    'acknowledge-release-day': { request: { id: string }; response: ReleaseDetailView };
    'list-songs': { request: Record<string, never>; response: SongsView };
    'show-song': { request: { id: string }; response: SongDetailView };
    'create-song': { request: { title: string }; response: CreatedView };
    'edit-song': {
        request: {
            id: string;
            title: string;
            bpm: number | null;
            key: string | null;
            tuning: string | null;
            durationSeconds: number | null;
            isrc: string | null;
            notes: string | null;
        };
        response: SongDetailView;
    };
    'delete-song': { request: { id: string }; response: null };
    'shelve-song': { request: { id: string }; response: SongDetailView };
    'unshelve-song': { request: { id: string }; response: SongDetailView };
    'set-stage-status': { request: { stageId: string; status: WorkStatus }; response: SongDetailView };
    'add-stage': {
        request: { songId: string; title: string; position: number | null; status?: WorkStatus; notes?: string | null };
        response: SongDetailView;
    };
    'rename-stage': { request: { stageId: string; title: string | null }; response: SongDetailView };
    'describe-stage': { request: { stageId: string; notes: string | null }; response: SongDetailView };
    'reorder-stages': { request: { songId: string; stageIds: string[] }; response: SongDetailView };
    'remove-stage': { request: { stageId: string }; response: SongDetailView };
    'complete-song-stages': { request: { songId: string }; response: SongDetailView };
    'choose-final-master': { request: { songId: string; linkId: string | null }; response: SongDetailView };
    'show-next': { request: Record<string, never>; response: NextView };
    'set-step-status': { request: { stepId: string; status: WorkStatus }; response: ReleaseDetailView };
    'add-plan-step': {
        request: {
            releaseId: string;
            title: string;
            phase: PlanPhase;
            offsetDays: number | null;
            deadline: DayString | null;
            pinnedOn?: DayString | null;
            notes?: string | null;
            status?: WorkStatus;
        };
        response: ReleaseDetailView;
    };
    'edit-plan-step': { request: { stepId: string; title: string | null; notes: string | null }; response: ReleaseDetailView };
    'move-plan-step': { request: { stepId: string; deadline: DayString }; response: ReleaseDetailView };
    'pin-plan-step': { request: { stepId: string; on: DayString | null }; response: ReleaseDetailView };
    'delete-plan-step': { request: { stepId: string }; response: ReleaseDetailView };
    'restore-template-steps': { request: { releaseId: string; skip?: string[] }; response: ReleaseDetailView };
    'catch-up-plan': { request: { releaseId: string; status: CatchUpStatus }; response: ReleaseDetailView };
    'show-library': { request: Record<string, never>; response: LibraryView };
    'add-library-root': { request: { path: string; name: string }; response: LibraryView };
    'rename-library-root': { request: { id: string; name: string }; response: LibraryView };
    'move-library-root': { request: { id: string; path: string }; response: LibraryView };
    'remove-library-root': { request: { id: string }; response: LibraryView };
    'link-files': { request: { target: LinkTargetRequest; paths: string[]; kind: FileKind | null }; response: LinkReportView };
    'relink-file': { request: { linkId: string; path: string }; response: FileLinkView };
    'edit-file-link': { request: { linkId: string; label: string | null; kind: FileKind; version: number | null }; response: FileLinkView };
    'unlink-file': { request: { linkId: string }; response: null };
    'attach-file-link': { request: { linkId: string; target: { type: 'song' | 'stage'; id: string } }; response: FileLinkView };
    'locate-missing-file': { request: { linkId: string }; response: LocateView };
    'preview-song-folder-import': { request: { folder: string }; response: ImportPreviewView };
    'import-song-folders': { request: { folder: string; names: string[] }; response: ImportReportView };
    'undo-song-folder-import': { request: { songIds: string[]; linkIds: string[] }; response: null };
    'scan-link-suggestions': { request: { rootId: string }; response: LinkSuggestionsView };
    'accept-link-suggestions': { request: { items: AcceptedSuggestionRequest[] }; response: LinkReportView };
    'open-linked-file': { request: { linkId: string }; response: null };
    'reveal-linked-file': { request: { linkId: string }; response: null };
    'quick-look-linked-file': { request: { linkId: string }; response: null };
    'show-library-root': { request: { id: string }; response: null };
    'choose-paths': { request: { purpose: ChoosePathsPurpose }; response: DialogResultView };
    'open-external': { request: { url: string }; response: null };
    'open-data-folder': { request: Record<string, never>; response: null };
    'open-licences': { request: { which: Licence }; response: null };
    'configure-backup': { request: { enabled: boolean }; response: SettingsView };
    'choose-backup-folder': { request: Record<string, never>; response: SettingsView };
    'back-up-now': { request: Record<string, never>; response: BackupReportView };
    'export-data': { request: Record<string, never>; response: ExportReportView };
    'restore-from-export': { request: Record<string, never>; response: RestoreRequestView };
    'show-context-menu': { request: { items: ContextMenuItemRequest[] }; response: { chosen: RowMenuId | null } };
    'set-page-context': { request: { linkFiles: boolean }; response: null };
    'show-publishing': { request: Record<string, never>; response: PublishingView };
    'start-promotion': { request: { songId: string; on: DayString }; response: PublishingView };
    'stop-promotion': { request: { songId: string; on: DayString }; response: PublishingView };
    'set-post-status': { request: { key: string; status: WorkStatus }; response: PublishingView };
    'set-video-progress': { request: { keys: string[]; progress: VideoProgress }; response: PublishingView };
    'preview-shoot': { request: { day: DayString; seriesId: string | null }; response: ShootPreviewView };
    'mark-shoot': { request: { day: DayString; keys: string[] }; response: PublishingView };
    'edit-post': {
        request: {
            key: string;
            songId: string | null;
            kind: PostKind | null;
            title: string | null;
            notes: string | null;
            day?: DayString;
            status?: WorkStatus;
            progress?: VideoProgress;
            seriesId?: string | null;
        };
        response: PublishingView;
    };
    'move-post': { request: { key: string; day: DayString }; response: PostChangeView };
    'swap-posts': { request: { first: string; second: string }; response: PostChangeView };
    'replace-post-series': { request: { key: string; seriesId: string; songId?: string | null }; response: PublishingView };
    'add-post': {
        request: {
            day: DayString;
            songId: string | null;
            kind: PostKind | null;
            title: string | null;
            notes: string | null;
            status?: WorkStatus;
            clipIds?: string[];
            seriesId?: string | null;
            days?: PostDayView[];
        };
        response: PostChangeView;
    };
    'delete-post': { request: { key: string }; response: PostChangeView };
    'restore-post-days': {
        request: {
            days: PostDayView[];
            remove: { key: string; left: PostStateView } | null;
            series: SeriesFirstDayView | null;
        };
        response: PublishingView;
    };
    'configure-publishing': {
        request: { everyDays: number; dayBefore: number; releaseDay: number; dayAfter: number; platforms: Platform[]; shootBatch: number };
        response: SettingsView;
    };
    'configure-task-sharing': {
        request: { enabled: boolean; target?: TaskTargetName; url?: string; token?: string };
        response: SettingsView;
    };
    'save-sp-plugin': { request: Record<string, never>; response: { canceled: true } | SavedPluginView };
    'preview-stats-import': { request: { paths: string[] }; response: StatsImportPreviewView };
    'import-stats': { request: { files: StatsImportFileRequest[] }; response: StatsImportReportView };
    'connect-stats': { request: { token: string }; response: StatsConnectionView[] };
    'update-stats': { request: Record<string, never>; response: null };
    'disconnect-stats': { request: { platform: ConnectablePlatform }; response: StatsConnectionView[] };
    'start-stats-sign-in': {
        request: { platform: SignInPlatform; client: { id: string; secret: string } | null };
        response: StatsConnectionView[];
    };
    'cancel-stats-sign-in': { request: { platform: SignInPlatform }; response: StatsConnectionView[] };
    'delete-stat-import': { request: { importIds: string[] }; response: StatsView };
    'show-stats': { request: Record<string, never>; response: StatsView };
    'match-stat-row': { request: { rowId: string; to: StatMatchTarget }; response: StatsView };
    'unmatch-stat-row': { request: { rowId: string }; response: StatsView };
    'rematch-stat-rows': { request: Record<string, never>; response: StatsView };
    'show-promotion-review': { request: { releaseId: string }; response: PromotionReviewView };
    'show-release-sheet': { request: { releaseId: string }; response: ReleaseSheetView };
    'save-release-sheet': { request: { releaseId: string }; response: { canceled: true } | SavedSheetView };
    'edit-artist-identity': { request: { artistName: string | null; labelName: string | null }; response: SettingsView };
    'edit-release-genres': { request: { releaseId: string; genre: string | null; subgenre: string | null }; response: ReleaseDetailView };
    'edit-song-metadata': {
        request: {
            songId: string;
            versionLabel: string | null;
            language: string | null;
            explicit: boolean | null;
            instrumental: boolean;
            previewStartSeconds: number | null;
            iswc: string | null;
            publisher: string | null;
            followPhono: boolean;
        };
        response: SongDetailView;
    };
    'edit-song-lyrics': { request: { songId: string; lyrics: string | null }; response: SongDetailView };
    'choose-song-take': { request: { songId: string; take: SongTake | null }; response: SongDetailView };
    'choose-song-closeness': { request: { songId: string; closeness: SongCloseness | null }; response: SongDetailView };
    'record-sacem-declaration': { request: { songId: string; on: DayString | null }; response: SongDetailView };
    'list-contributors': { request: Record<string, never>; response: ContributorsView };
    'create-contributor': { request: ContributorRequest & { id?: string }; response: ContributorsView };
    'edit-contributor': { request: ContributorRequest & { id: string }; response: ContributorsView };
    'delete-contributor': { request: { id: string }; response: ContributorsView };
    'set-song-credits': {
        request: {
            songId: string;
            writers: { contributorId: string; lyrics: boolean; music: boolean; shareBp: number | null }[];
            credits: { contributorId: string; role: CreditRole; instrument: string | null }[];
        };
        response: SongDetailView;
    };
    'show-footage': { request: Record<string, never>; response: FootageView };
    'preview-clip-import': { request: { target: ClipTargetRequest; folder: string }; response: ClipImportPreviewView };
    'import-clips': {
        request: { target: ClipTargetRequest; folder: string; files: ClipImportFileRequest[]; linkFolder: boolean };
        response: ClipImportReportView;
    };
    'undo-clip-import': { request: { linkIds: string[] }; response: null };
    'tag-clips': { request: { clips: { linkId: string; songId: string | null; kind: PostKind | null }[] }; response: FootageView };
    'pick-clip': { request: { linkId: string; postKey: string }; response: FootageView };
    'unpick-clip': { request: { linkId: string }; response: FootageView };
    'set-post-clips': { request: { postKey: string; linkIds: string[] }; response: FootageView };
    'mark-clips-used': { request: { clips: { linkId: string; on: DayString | null }[] }; response: FootageView };
    'show-series': { request: Record<string, never>; response: SeriesListView };
    'show-series-episodes': { request: { seriesId: string }; response: SeriesEpisodesView };
    'create-series': {
        request: SeriesRequest & { everyDays: number; firstOn?: DayString; state: SeriesState };
        response: SeriesListView;
    };
    'edit-series': {
        request: SeriesRequest & { seriesId: string; everyDays?: number; firstOn?: DayString; days?: SeriesDayView[] };
        response: SeriesChangeView;
    };
    'set-series-state': {
        request: { seriesId: string; state: SeriesState; firstOn?: DayString; everyDays?: number; days?: SeriesDayView[] };
        response: SeriesChangeView;
    };
    'delete-series': { request: { seriesId: string }; response: SeriesListView };
    'choose-rhythm-series': { request: { seriesId: string | null }; response: SeriesListView };
}

export interface SeriesVideoRequest {
    day: number;
    kind: PostKind | null;
}

export interface SeriesRequest {
    name: string;
    premise: string | null;
    rules: string | null;
    videos: SeriesVideoRequest[];
    videosPerShoot: number;
}

export interface ContributorRequest {
    creditedName: string;
    legalName: string | null;
    isSelf: boolean;
    sacemMember: boolean;
    ipi: string | null;
    coad: string | null;
}

export const CHANNELS = {
    'show-session': 'query',
    'show-settings': 'query',
    'choose-language': 'command',
    'choose-appearance': 'command',
    'complete-onboarding': 'command',
    'list-releases': 'query',
    'show-release': 'query',
    'create-release': 'command',
    'edit-release': 'command',
    'reschedule-release': 'command',
    'change-release-type': 'command',
    'delete-release': 'command',
    'add-track': 'command',
    'add-new-song-to-release': 'command',
    'remove-track': 'command',
    'reorder-tracks': 'command',
    'promote-track-to-single': 'command',
    'make-single-from-song': 'command',
    'attach-single': 'command',
    'detach-single': 'command',
    'choose-cover': 'command',
    'acknowledge-release-day': 'command',
    'list-songs': 'query',
    'show-song': 'query',
    'create-song': 'command',
    'edit-song': 'command',
    'delete-song': 'command',
    'shelve-song': 'command',
    'unshelve-song': 'command',
    'set-stage-status': 'command',
    'add-stage': 'command',
    'rename-stage': 'command',
    'describe-stage': 'command',
    'reorder-stages': 'command',
    'remove-stage': 'command',
    'complete-song-stages': 'command',
    'choose-final-master': 'command',
    'show-next': 'query',
    'set-step-status': 'command',
    'add-plan-step': 'command',
    'edit-plan-step': 'command',
    'move-plan-step': 'command',
    'pin-plan-step': 'command',
    'delete-plan-step': 'command',
    'restore-template-steps': 'command',
    'catch-up-plan': 'command',
    'show-library': 'query',
    'add-library-root': 'command',
    'rename-library-root': 'command',
    'move-library-root': 'command',
    'remove-library-root': 'command',
    'link-files': 'command',
    'relink-file': 'command',
    'edit-file-link': 'command',
    'unlink-file': 'command',
    'attach-file-link': 'command',
    'locate-missing-file': 'scan',
    'preview-song-folder-import': 'scan',
    'import-song-folders': 'command',
    'undo-song-folder-import': 'command',
    'scan-link-suggestions': 'scan',
    'accept-link-suggestions': 'command',
    'open-linked-file': 'action',
    'reveal-linked-file': 'action',
    'quick-look-linked-file': 'action',
    'show-library-root': 'action',
    'choose-paths': 'action',
    'open-external': 'action',
    'open-data-folder': 'action',
    'open-licences': 'action',
    'configure-backup': 'command',
    'choose-backup-folder': 'command',
    'back-up-now': 'command',
    'export-data': 'action',
    'restore-from-export': 'action',
    'show-context-menu': 'action',
    'set-page-context': 'action',
    'show-publishing': 'query',
    'start-promotion': 'command',
    'stop-promotion': 'command',
    'set-post-status': 'command',
    'set-video-progress': 'command',
    'preview-shoot': 'query',
    'mark-shoot': 'command',
    'edit-post': 'command',
    'move-post': 'command',
    'swap-posts': 'command',
    'replace-post-series': 'command',
    'add-post': 'command',
    'delete-post': 'command',
    'restore-post-days': 'command',
    'configure-publishing': 'command',
    'configure-task-sharing': 'command',
    'save-sp-plugin': 'action',
    'connect-stats': 'action',
    'update-stats': 'action',
    'disconnect-stats': 'command',
    'start-stats-sign-in': 'action',
    'cancel-stats-sign-in': 'action',
    'preview-stats-import': 'scan',
    'import-stats': 'command',
    'delete-stat-import': 'command',
    'show-stats': 'query',
    'match-stat-row': 'command',
    'unmatch-stat-row': 'command',
    'rematch-stat-rows': 'command',
    'show-promotion-review': 'query',
    'show-release-sheet': 'query',
    'save-release-sheet': 'action',
    'edit-artist-identity': 'command',
    'edit-release-genres': 'command',
    'edit-song-metadata': 'command',
    'edit-song-lyrics': 'command',
    'choose-song-take': 'command',
    'choose-song-closeness': 'command',
    'record-sacem-declaration': 'command',
    'list-contributors': 'query',
    'create-contributor': 'command',
    'edit-contributor': 'command',
    'delete-contributor': 'command',
    'set-song-credits': 'command',
    'show-footage': 'query',
    'preview-clip-import': 'scan',
    'import-clips': 'command',
    'undo-clip-import': 'command',
    'tag-clips': 'command',
    'pick-clip': 'command',
    'unpick-clip': 'command',
    'set-post-clips': 'command',
    'mark-clips-used': 'command',
    'show-series': 'query',
    'show-series-episodes': 'query',
    'create-series': 'command',
    'edit-series': 'command',
    'set-series-state': 'command',
    'delete-series': 'command',
    'choose-rhythm-series': 'command',
} as const satisfies Record<keyof ChannelMap, ChannelKind>;

export type ChannelName = keyof ChannelMap;
export type ChannelOfKind<K extends ChannelKind> = { [C in ChannelName]: (typeof CHANNELS)[C] extends K ? C : never }[ChannelName];
export type QueryChannelName = ChannelOfKind<'query'>;
export type ScanChannelName = ChannelOfKind<'scan'>;
export type ReadChannelName = ChannelOfKind<'query' | 'scan'>;
export type CommandChannelName = ChannelOfKind<'command'>;
export type ActionChannelName = ChannelOfKind<'action'>;
export type RequestOf<C extends ChannelName> = ChannelMap[C]['request'];
export type ResponseOf<C extends ChannelName> = ChannelMap[C]['response'];

export const EVENT_CHANNEL = 'injust:event';
