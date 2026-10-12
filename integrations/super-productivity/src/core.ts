import {
    SP_JOURNAL_FORMAT,
    SP_JOURNAL_VERSION,
    TASK_FEED_FORMAT,
    TASK_FEED_VERSION,
    type JournalEventType,
    type TaskFeed,
    type TaskFeedClosed,
    type TaskFeedItem,
    type TaskJournal,
    type TaskJournalEvent,
} from '../../../src/contract/taskFeed';
import { fill, type Copy } from './copy';
import type { FilePort, SpApi, SpTask, SpTaskChanges, UiPort } from './types';

export const PLUGIN_VERSION = '1.0.0';
export const DELETE_GRACE_MS = 10_000;
export const HORIZONS: readonly (number | null)[] = [7, 14, 28, null];
export const DEFAULT_HORIZON = 14;
export const REFUSALS_REMEMBERED = 50;
const DAY_MS = 86_400_000;
const SEPARATOR = '---';

export type StatusState = 'ok' | 'no_feed' | 'unreadable' | 'update_plugin' | 'paused' | 'project_deleted' | 'stopped';

export interface MappedItem {
    task: string;
    rev: string;
    day: string | null;
    title: string;
    done: boolean;
    event: { seq: number; type: JournalEventType; acked: boolean } | null;
}

export interface PluginSettings {
    horizonDays: number | null;
    studio: boolean;
}

export interface PluginState {
    v: 1;
    epoch: string;
    nextSeq: number;
    instance: string | null;
    projectId: string | null;
    paused: 'project_deleted' | 'stopped' | null;
    tags: Record<string, string>;
    settings: PluginSettings;
    items: Record<string, MappedItem>;
    pending: TaskJournalEvent[];
    dismissed: string[];
    kept: { item: string; task: string; title: string }[];
    refusalsSeen: number[];
    deletions: { item: string; task: string; title: string; since: number }[];
    feedSeen: { instance: string; seq: number; at: string } | null;
}

export interface Status {
    state: StatusState;
    readAt: string | null;
    refused: { title: string; type: string }[];
}

export function marker(item: string): string {
    return `<!-- injust:${item} -->`;
}

export function freshState(epoch: string): PluginState {
    return {
        v: 1,
        epoch,
        nextSeq: 1,
        instance: null,
        projectId: null,
        paused: null,
        tags: {},
        settings: { horizonDays: DEFAULT_HORIZON, studio: true },
        items: {},
        pending: [],
        dismissed: [],
        kept: [],
        refusalsSeen: [],
        deletions: [],
        feedSeen: null,
    };
}

export function stateFrom(raw: string | null, epoch: () => string): PluginState {
    if (raw === null) {
        return freshState(epoch());
    }
    try {
        const parsed = JSON.parse(raw) as Partial<PluginState> | null;
        if (parsed?.v !== 1 || typeof parsed.epoch !== 'string') {
            return freshState(epoch());
        }
        return { ...freshState(parsed.epoch), ...parsed };
    } catch {
        return freshState(epoch());
    }
}

export function ownNotes(notes: string | undefined): string {
    const text = notes ?? '';
    const at = text.indexOf('<!-- injust:');
    if (at === -1) {
        return text.trim();
    }
    const head = text.slice(0, at);
    const lines = head.split('\n');
    const separator = lines.lastIndexOf(SEPARATOR);
    return (separator === -1 ? head : lines.slice(0, separator).join('\n')).trim();
}

export function notesWith(notes: string | undefined, item: TaskFeedItem): string {
    const own = ownNotes(notes);
    const tail = [SEPARATOR, item.block, marker(item.id)].filter((line) => line.length > 0).join('\n');
    return own.length === 0 ? tail : `${own}\n\n${tail}`;
}

function addDays(day: string, days: number): string {
    return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function parseFeed(text: string): TaskFeed | 'unreadable' | 'update_plugin' {
    let raw: unknown;
    try {
        raw = JSON.parse(text);
    } catch {
        return 'unreadable';
    }
    if (typeof raw !== 'object' || raw === null) {
        return 'unreadable';
    }
    const feed = raw as Partial<TaskFeed>;
    if (feed.format !== TASK_FEED_FORMAT || typeof feed.version !== 'number') {
        return 'unreadable';
    }
    if (Math.trunc(feed.version) > TASK_FEED_VERSION) {
        return 'update_plugin';
    }
    if (typeof feed.instance !== 'string' || typeof feed.seq !== 'number' || !Array.isArray(feed.open) || !Array.isArray(feed.closed)) {
        return 'unreadable';
    }
    return feed as TaskFeed;
}

const sameDay = (task: SpTask): string | null => task.dueDay ?? null;

export class Bridge {
    private feed: TaskFeed | null = null;
    private stamp: string | null = null;
    private dirty = false;
    private archived: SpTask[] | null = null;
    status: Status = { state: 'no_feed', readAt: null, refused: [] };

    constructor(
        private readonly sp: SpApi,
        private readonly files: FilePort,
        private readonly ui: UiPort,
        readonly state: PluginState,
        private readonly copy: Copy,
        private readonly meta: { readonly sp: string },
    ) {}

    isMapped(taskId: string): boolean {
        return Object.values(this.state.items).some((mapped) => mapped.task === taskId);
    }

    noteDeleted(taskId: string, now: number): void {
        const entry = Object.entries(this.state.items).find(([, mapped]) => mapped.task === taskId);
        if (entry === undefined || this.state.deletions.some((deletion) => deletion.item === entry[0])) {
            return;
        }
        this.state.deletions.push({ item: entry[0], task: taskId, title: entry[1].title, since: now });
    }

    async useProject(projectId: string | null): Promise<void> {
        const previous = this.state.projectId;
        if (projectId !== null && projectId === previous) {
            return;
        }
        const byId = new Map((await this.sp.getTasks()).map((task) => [task.id, task]));
        for (const [id, mapped] of Object.entries(this.state.items)) {
            const task = byId.get(mapped.task) ?? null;
            if (task === null || task.projectId === previous) {
                await this.retire(id, mapped, task);
            }
        }
        this.state.projectId = projectId;
        this.state.paused = null;
        this.state.dismissed = [];
        this.state.deletions = [];
    }

    async cycle(now: number): Promise<Status> {
        this.dirty = false;
        this.archived = null;
        if (this.state.paused === 'stopped') {
            return this.report('stopped');
        }
        const feed = await this.loadFeed();
        if (typeof feed === 'string') {
            return this.report(feed);
        }
        if (feed.state === 'paused') {
            return this.report('paused');
        }
        this.adopt(feed);
        this.acknowledge(feed);
        if (!(await this.ensureProject())) {
            await this.writeJournal(now);
            return this.report('project_deleted');
        }
        const tasks = await this.sp.getTasks();
        const byId = new Map(tasks.map((task) => [task.id, task]));
        this.relink(feed, tasks);
        await this.processDeletions(feed, byId, now);
        const open = new Map(feed.open.map((item) => [item.id, item]));
        const closed = new Map(feed.closed.map((item) => [item.id, item]));
        for (const item of feed.open) {
            await this.reconcileOpen(feed, item, byId, now);
        }
        for (const item of feed.closed) {
            await this.reconcileClosed(item, byId, now);
        }
        for (const [id, mapped] of Object.entries(this.state.items)) {
            if (!open.has(id) && !closed.has(id) && !this.state.deletions.some((deletion) => deletion.item === id)) {
                await this.retire(id, mapped, byId.get(mapped.task) ?? null);
            }
        }
        this.state.dismissed = this.state.dismissed.filter((id) => open.has(id));
        this.state.kept = this.state.kept.filter((kept) => byId.has(kept.task));
        if (this.state.feedSeen?.seq !== feed.seq || this.state.feedSeen.instance !== feed.instance) {
            this.state.feedSeen = { instance: feed.instance, seq: feed.seq, at: new Date(now).toISOString() };
            this.dirty = true;
        }
        await this.writeJournal(now);
        return this.report('ok');
    }

    journal(now: number): TaskJournal {
        return {
            format: SP_JOURNAL_FORMAT,
            version: SP_JOURNAL_VERSION,
            epoch: this.state.epoch,
            plugin: PLUGIN_VERSION,
            sp: this.meta.sp,
            writtenAt: new Date(now).toISOString(),
            feedSeen: this.state.feedSeen,
            events: this.state.pending,
        };
    }

    async deleteKept(item: string): Promise<void> {
        const kept = this.state.kept.find((candidate) => candidate.item === item);
        if (kept !== undefined) {
            await this.sp.deleteTask(kept.task);
            this.state.kept = this.state.kept.filter((candidate) => candidate !== kept);
        }
    }

    private report(state: StatusState): Status {
        this.status = { state, readAt: this.state.feedSeen?.at ?? null, refused: this.status.refused };
        return this.status;
    }

    private async loadFeed(): Promise<TaskFeed | 'no_feed' | 'unreadable' | 'update_plugin'> {
        const stat = await this.files.statFeed();
        if (stat === null) {
            this.feed = null;
            this.stamp = null;
            return 'no_feed';
        }
        const stamp = `${String(stat.size)}:${String(stat.mtimeMs)}`;
        if (this.feed !== null && stamp === this.stamp) {
            return this.feed;
        }
        const text = await this.files.readFeed();
        if (text === null) {
            return 'no_feed';
        }
        const parsed = parseFeed(text);
        if (typeof parsed === 'string') {
            return parsed;
        }
        this.feed = parsed;
        this.stamp = stamp;
        return parsed;
    }

    private adopt(feed: TaskFeed): void {
        if (this.state.instance === feed.instance) {
            return;
        }
        this.state.instance = feed.instance;
        this.state.pending = [];
        this.state.refusalsSeen = [];
        for (const mapped of Object.values(this.state.items)) {
            mapped.event = null;
        }
        this.dirty = true;
    }

    private acknowledge(feed: TaskFeed): void {
        if (feed.journal.epoch !== this.state.epoch) {
            return;
        }
        const through = feed.journal.appliedThrough;
        const before = this.state.pending.length;
        this.state.pending = this.state.pending.filter((event) => event.seq > through);
        this.dirty ||= before !== this.state.pending.length;
        for (const mapped of Object.values(this.state.items)) {
            if (mapped.event !== null && mapped.event.seq <= through) {
                mapped.event.acked = true;
            }
        }
        const refused: Status['refused'] = [];
        for (const refusal of feed.journal.refused) {
            const title = this.state.items[refusal.item]?.title ?? refusal.item;
            refused.push({ title, type: refusal.reason.type });
            if (!this.state.refusalsSeen.includes(refusal.event)) {
                this.state.refusalsSeen = [...this.state.refusalsSeen, refusal.event].slice(-REFUSALS_REMEMBERED);
                this.ui.snack(fill(this.copy.refused, { title }));
            }
        }
        this.status = { ...this.status, refused };
    }

    private async ensureProject(): Promise<boolean> {
        const projects = await this.sp.getAllProjects();
        if (this.state.projectId !== null) {
            if (projects.some((project) => project.id === this.state.projectId)) {
                this.state.paused = null;
                return true;
            }
            this.state.paused = 'project_deleted';
            return false;
        }
        const found = projects.find((project) => project.title === this.copy.project);
        this.state.projectId = found?.id ?? (await this.sp.addProject({ title: this.copy.project }));
        this.state.paused = null;
        return true;
    }

    private async tagIds(titles: readonly string[]): Promise<string[]> {
        const ids: string[] = [];
        let known: Map<string, string> | null = null;
        for (const title of titles) {
            known ??= new Map((await this.sp.getAllTags()).map((tag) => [tag.id, tag.title]));
            const stored = this.state.tags[title];
            if (stored !== undefined && known.has(stored)) {
                ids.push(stored);
                continue;
            }
            const byTitle = [...known.entries()].find(([, name]) => name === title)?.[0];
            const id = byTitle ?? (await this.sp.addTag({ title }));
            known.set(id, title);
            this.state.tags[title] = id;
            ids.push(id);
        }
        return ids;
    }

    private relink(feed: TaskFeed, tasks: readonly SpTask[]): void {
        const wanted = new Set([...feed.open, ...feed.closed].map((item) => item.id).filter((id) => this.state.items[id] === undefined));
        if (wanted.size === 0) {
            return;
        }
        const mappedTasks = new Set([...Object.values(this.state.items), ...this.state.kept].map((mapped) => mapped.task));
        for (const task of tasks) {
            const match = /<!-- injust:(\S+) -->/u.exec(task.notes ?? '');
            const id = match?.[1];
            if (id !== undefined && wanted.has(id) && !mappedTasks.has(task.id)) {
                this.state.items[id] = { task: task.id, rev: '', day: sameDay(task), title: task.title, done: task.isDone, event: null };
                wanted.delete(id);
                mappedTasks.add(task.id);
            }
        }
    }

    private eligible(feed: TaskFeed, item: TaskFeedItem): boolean {
        if (this.state.dismissed.includes(item.id)) {
            return false;
        }
        if (item.due === null) {
            return item.kind === 'stage' && this.state.settings.studio;
        }
        const horizon = this.state.settings.horizonDays;
        return horizon === null || item.due <= addDays(feed.today, horizon);
    }

    private async findTask(id: string, byId: ReadonlyMap<string, SpTask>): Promise<SpTask | null> {
        const active = byId.get(id);
        if (active !== undefined) {
            return active;
        }
        this.archived ??= await this.sp.getArchivedTasks();
        return this.archived.find((task) => task.id === id) ?? null;
    }

    private queue(item: string, type: JournalEventType, at: number): void {
        const mapped = this.state.items[item];
        const seq = this.state.nextSeq;
        this.state.nextSeq += 1;
        this.state.pending.push({ seq, instance: this.state.instance ?? '', item, type, at: new Date(at).toISOString() });
        if (mapped !== undefined) {
            mapped.event = { seq, type, acked: false };
        }
        this.dirty = true;
    }

    private async create(item: TaskFeedItem): Promise<void> {
        const projectId = this.state.projectId;
        if (projectId === null) {
            return;
        }
        const tagIds = await this.tagIds(item.tags);
        const id = await this.sp.addTask({ title: this.copy.project, projectId, tagIds });
        await this.sp.updateTask(id, { title: item.title, notes: notesWith(undefined, item), dueDay: item.due, dueWithTime: null });
        this.state.items[item.id] = { task: id, rev: item.rev, day: item.due, title: item.title, done: false, event: null };
    }

    private async reconcileOpen(feed: TaskFeed, item: TaskFeedItem, byId: ReadonlyMap<string, SpTask>, now: number): Promise<void> {
        const mapped = this.state.items[item.id];
        if (this.state.deletions.some((deletion) => deletion.item === item.id)) {
            return;
        }
        if (mapped === undefined) {
            if (this.eligible(feed, item)) {
                await this.create(item);
            }
            return;
        }
        const task = await this.findTask(mapped.task, byId);
        if (task === null) {
            this.noteDeleted(mapped.task, now);
            return;
        }
        if (task.isDone) {
            if (mapped.event === null || (mapped.event.acked && mapped.event.type !== 'done')) {
                this.queue(item.id, 'done', task.doneOn ?? now);
                mapped.done = true;
            } else if (mapped.event.type === 'done' && mapped.event.acked) {
                await this.sp.updateTask(task.id, { isDone: false, dueDay: mapped.day });
                mapped.done = false;
                mapped.event = null;
            }
            return;
        }
        if (mapped.event?.type !== 'done' || mapped.event.acked) {
            mapped.done = false;
        }
        if (mapped.event?.acked === true) {
            mapped.event = null;
        }
        const timed = task.dueWithTime !== undefined && task.dueWithTime !== null;
        const followsInjust = !timed && sameDay(task) === mapped.day;
        if (mapped.rev !== item.rev) {
            const tagIds = await this.tagIds(item.tags);
            const changes: SpTaskChanges = {
                title: item.title,
                notes: notesWith(task.notes, item),
                tagIds: [...new Set([...task.tagIds, ...tagIds])],
            };
            if (!timed) {
                changes.dueDay = followsInjust ? item.due : sameDay(task);
            }
            await this.sp.updateTask(task.id, changes);
            mapped.rev = item.rev;
            mapped.title = item.title;
            if (followsInjust) {
                mapped.day = item.due;
            }
        } else if (followsInjust && item.due !== mapped.day) {
            await this.sp.updateTask(task.id, { dueDay: item.due, dueWithTime: null });
            mapped.day = item.due;
        }
    }

    private async reconcileClosed(item: TaskFeedClosed, byId: ReadonlyMap<string, SpTask>, now: number): Promise<void> {
        const mapped = this.state.items[item.id];
        if (mapped === undefined || this.state.deletions.some((deletion) => deletion.item === item.id)) {
            return;
        }
        const task = await this.findTask(mapped.task, byId);
        if (task === null) {
            this.unmap(item.id);
            return;
        }
        if (task.isDone) {
            mapped.done = true;
            if (mapped.event?.acked === true) {
                mapped.event = null;
            }
            return;
        }
        if (mapped.event !== null && !mapped.event.acked) {
            return;
        }
        if (mapped.event?.type === 'reopened' && mapped.event.acked) {
            await this.sp.updateTask(task.id, { isDone: true });
            mapped.done = true;
            mapped.event = null;
            return;
        }
        if (mapped.done) {
            this.queue(item.id, 'reopened', task.updated ?? now);
            mapped.done = false;
            return;
        }
        if (item.status === 'done') {
            await this.sp.updateTask(task.id, { isDone: true });
            mapped.done = true;
            return;
        }
        await this.retire(item.id, mapped, task);
    }

    private unmap(id: string): void {
        this.state.items = Object.fromEntries(Object.entries(this.state.items).filter(([key]) => key !== id));
    }

    private untouched(task: SpTask, mapped: MappedItem): boolean {
        return (
            !task.isDone &&
            task.timeSpent === 0 &&
            task.subTaskIds.length === 0 &&
            ownNotes(task.notes).length === 0 &&
            task.title === mapped.title
        );
    }

    private async retire(id: string, mapped: MappedItem, task: SpTask | null): Promise<void> {
        this.unmap(id);
        if (task === null) {
            return;
        }
        if (this.untouched(task, mapped)) {
            await this.sp.deleteTask(task.id);
        } else if (!task.isDone) {
            this.state.kept.push({ item: id, task: task.id, title: task.title });
        }
    }

    private async processDeletions(feed: TaskFeed, byId: ReadonlyMap<string, SpTask>, now: number): Promise<void> {
        const due = this.state.deletions.filter((deletion) => now - deletion.since >= DELETE_GRACE_MS);
        for (const deletion of due) {
            this.state.deletions = this.state.deletions.filter((candidate) => candidate !== deletion);
            if ((await this.findTask(deletion.task, byId)) !== null) {
                continue;
            }
            const stillOpen = feed.open.some((item) => item.id === deletion.item);
            this.unmap(deletion.item);
            if (!stillOpen) {
                continue;
            }
            if (await this.ui.askSkip(deletion.title)) {
                this.queue(deletion.item, 'skipped', now);
            }
            this.state.dismissed.push(deletion.item);
        }
    }

    private async writeJournal(now: number): Promise<void> {
        if (!this.dirty) {
            return;
        }
        await this.files.writeJournal(`${JSON.stringify(this.journal(now), null, 2)}\n`);
        this.dirty = false;
    }
}
