export const TASK_FEED_FORMAT = 'injust-releases/task-feed';
export const TASK_FEED_VERSION = 1;
export const SP_JOURNAL_FORMAT = 'injust-releases/sp-journal';
export const SP_JOURNAL_VERSION = 1;
export const TASK_FEED_FILE = 'tasks.json';
export const SP_JOURNAL_FILE = 'journal.json';
export const SP_BRIDGE_FOLDER = 'injust-releases-sp';

export type TaskItemKind = 'step' | 'stage' | 'post';
export type TaskFeedState = 'on' | 'paused';
export type ClosedStatus = 'done' | 'skipped';
export type JournalEventType = 'done' | 'reopened' | 'skipped';

export interface TaskFeedItem {
    id: string;
    kind: TaskItemKind;
    rev: string;
    title: string;
    due: string | null;
    tags: string[];
    block: string;
}

export interface TaskFeedClosed {
    id: string;
    status: ClosedStatus;
    at: string;
}

export interface TaskFeedRefusal {
    event: number;
    item: string;
    reason: { type: string; params: Record<string, string | number> };
}

export interface TaskFeed {
    format: typeof TASK_FEED_FORMAT;
    version: number;
    instance: string;
    seq: number;
    generatedAt: string;
    today: string;
    language: 'en' | 'fr';
    state: TaskFeedState;
    journal: { epoch: string | null; appliedThrough: number; refused: TaskFeedRefusal[] };
    open: TaskFeedItem[];
    closed: TaskFeedClosed[];
}

export interface TaskJournalEvent {
    seq: number;
    instance: string;
    item: string;
    type: JournalEventType;
    at: string;
}

export interface TaskJournal {
    format: typeof SP_JOURNAL_FORMAT;
    version: number;
    epoch: string;
    plugin: string;
    sp: string;
    writtenAt: string;
    feedSeen: { instance: string; seq: number; at: string } | null;
    events: TaskJournalEvent[];
}
