import type {
    AgendaItemView,
    FileLinkView,
    GateView,
    NextView,
    PromotedSongView,
    ReleaseRefView,
    ReleaseSummaryView,
    SongDetailView,
    SongSummaryView,
    StageView,
    WorkStatus,
} from '../../../contract/views';

type StepItem = Extract<AgendaItemView, { kind: 'step' }>;
type StageItem = Extract<AgendaItemView, { kind: 'stage' }>;

export const releaseRef = (over: Partial<ReleaseRefView> = {}): ReleaseRefView => ({
    id: 'ep',
    title: 'Untitled EP',
    type: 'ep',
    tone: 'berry',
    releaseOn: '2027-09-17',
    out: false,
    ...over,
});

export const releaseSummary = (over: Partial<ReleaseSummaryView> = {}): ReleaseSummaryView => ({
    ...releaseRef(),
    daysToGo: 78,
    parent: null,
    trackCount: 5,
    singleCount: 0,
    planCounts: { total: 28, closed: 1, overdue: 0, nextDeadline: null },
    coverLinkId: null,
    warningCount: 0,
    ...over,
});

export const songSummary = (over: Partial<SongSummaryView> = {}): SongSummaryView => ({
    id: 'song',
    title: 'She Needs Help',
    state: 'in_progress',
    released: false,
    progress: 50,
    currentStage: { id: 'stage', key: 'mixing', title: null, status: 'in_progress', position: 11 },
    stageCount: 13,
    durationSeconds: null,
    releases: [],
    neededBy: null,
    hasFinalMaster: false,
    createdAt: '2026-10-08T07:00:00.000Z',
    ...over,
});

export const mixGate = (statuses: (WorkStatus | null)[]): GateView => ({
    kind: 'stage',
    stage: 'mixing',
    satisfied: statuses.every((status) => status === 'done' || status === 'skipped' || status === null),
    songs: statuses.map((status, index) => ({ id: `song-${String(index + 1)}`, title: `Song ${String(index + 1)}`, status })),
});

export const stepItem = (over: Partial<StepItem> = {}): StepItem => ({
    kind: 'step',
    id: 'step',
    release: releaseRef(),
    templateKey: 'press_kit_updated',
    title: null,
    phase: 'promotion',
    deadline: '2027-07-02',
    status: 'todo',
    overdue: false,
    gate: null,
    video: null,
    ...over,
});

export const stageItem = (over: Partial<StageItem> = {}): StageItem => ({
    kind: 'stage',
    id: 'stage',
    song: { id: 'song', title: 'She Needs Help' },
    stage: 'mixing',
    stageStatus: 'in_progress',
    release: releaseRef(),
    deadline: '2027-07-09',
    overdue: false,
    ...over,
});

export const nextView = (over: Partial<NextView> = {}): NextView => ({
    today: '2027-07-01',
    weekEnd: '2027-07-02',
    nextWeekEnd: '2027-07-09',
    horizon: '2027-08-26',
    nextRelease: null,
    celebration: null,
    overdue: [],
    thisWeek: [],
    nextWeek: [],
    later: [],
    beyondCount: 0,
    unscheduled: [],
    focusSongs: [],
    videosToday: 0,
    ...over,
});

export const fileLink = (over: Partial<FileLinkView> = {}): FileLinkView => ({
    id: 'link',
    kind: 'master',
    fileType: 'audio',
    name: 'Break me_Master02.wav',
    label: null,
    version: 2,
    displayPath: '~/Music/Injust/Break me/Break me_Master02.wav',
    absolutePath: '/Users/test/Music/Injust/Break me/Break me_Master02.wav',
    root: { id: 'root', name: 'Music' },
    relativePath: 'Break me/Break me_Master02.wav',
    isDirectory: false,
    missing: false,
    sizeBytes: 1024,
    modifiedAt: '2027-06-30T10:00:00.000Z',
    playable: true,
    previewable: false,
    openable: true,
    opensWith: 'default',
    final: false,
    target: { type: 'song', id: 'song' },
    addedAt: '2027-06-30T10:00:00.000Z',
    ...over,
});

export const stageView = (over: Partial<StageView> = {}): StageView => ({
    id: 'stage',
    key: 'mixing',
    title: null,
    position: 11,
    status: 'todo',
    notes: null,
    startedAt: null,
    completedAt: null,
    locked: null,
    neededBy: null,
    files: [],
    ...over,
});

export const promotedSong = (over: Partial<PromotedSongView> = {}): PromotedSongView => ({
    song: { id: 'song', title: 'She Needs Help' },
    state: 'none',
    since: null,
    stopsOn: null,
    joinsOn: null,
    joinsWith: null,
    stoppedOn: null,
    backOn: null,
    backWith: null,
    phase: null,
    outSince: null,
    lastPost: null,
    nextPost: null,
    ...over,
});

export const songDetail = (over: Partial<SongDetailView> = {}): SongDetailView => ({
    ...songSummary(),
    today: '2027-07-01',
    bpm: null,
    key: null,
    tuning: null,
    isrc: null,
    notes: null,
    shelvedAt: null,
    updatedAt: '2027-06-30T10:00:00.000Z',
    stages: [],
    masters: [],
    files: [],
    finalMasterId: null,
    promotion: promotedSong(),
    posts: [],
    ...over,
});
