import type { TaskFeed, TaskFeedClosed, TaskFeedItem, TaskJournal } from '../../src/contract/taskFeed';
import { TASK_FEED_FORMAT } from '../../src/contract/taskFeed';
import type {
    FilePort,
    FileStamp,
    SpApi,
    SpNewTask,
    SpProject,
    SpTag,
    SpTask,
    SpTaskChanges,
    UiPort,
} from '../../integrations/super-productivity/src/types';

const SHORT_TAG = /(^|\s)#(\S+)/gu;
const SHORT_PROJECT = /(^|\s)\+(\S+)/gu;
const SHORT_DATE = /(^|\s)@(\S+)/gu;
const SHORT_ESTIMATE = /(^|\s)(\d+)(h|m)(?=\s|$)/gu;
const SHORT_URL = /(^|\s)(https?:\/\/\S+)/gu;

export class FakePluginApi implements SpApi {
    readonly tasks = new Map<string, SpTask>();
    readonly archive = new Map<string, SpTask>();
    readonly projects: SpProject[] = [];
    readonly tags: SpTag[] = [];
    readonly calls: { method: string; args: unknown[] }[] = [];
    todayContext = false;
    today = '2027-07-01';
    now = Date.parse('2027-07-01T08:00:00Z');
    private counter = 0;

    private id(prefix: string): string {
        this.counter += 1;
        return `${prefix}${String(this.counter)}`;
    }

    private shortSyntax(task: SpTask, title: string): void {
        let rest = title;
        for (const match of title.matchAll(SHORT_TAG)) {
            const name = match[2] ?? '';
            const tag = this.tags.find((candidate) => candidate.title === name) ?? { id: this.id('tag'), title: name };
            if (!this.tags.includes(tag)) {
                this.tags.push(tag);
            }
            task.tagIds = [...task.tagIds, tag.id];
            rest = rest.replace(match[0], match[1] ?? '');
        }
        for (const pattern of [SHORT_PROJECT, SHORT_DATE, SHORT_ESTIMATE, SHORT_URL]) {
            rest = rest.replace(pattern, '$1');
        }
        if (SHORT_DATE.test(title)) {
            task.dueDay = this.today;
        }
        task.title = rest.replace(/\s+/gu, ' ').trim();
    }

    getTasks(): Promise<SpTask[]> {
        this.calls.push({ method: 'getTasks', args: [] });
        return Promise.resolve([...this.tasks.values()].map((task) => ({ ...task })));
    }

    getArchivedTasks(): Promise<SpTask[]> {
        this.calls.push({ method: 'getArchivedTasks', args: [] });
        return Promise.resolve([...this.archive.values()].map((task) => ({ ...task })));
    }

    addTask(data: SpNewTask): Promise<string> {
        this.calls.push({ method: 'addTask', args: [data] });
        if (!this.projects.some((project) => project.id === data.projectId)) {
            return Promise.reject(new Error('Unknown project'));
        }
        if (!data.tagIds.every((id) => this.tags.some((tag) => tag.id === id))) {
            return Promise.reject(new Error('Unknown tag'));
        }
        const task: SpTask = {
            id: this.id('task'),
            title: data.title,
            notes: '',
            isDone: false,
            projectId: data.projectId,
            tagIds: [...data.tagIds],
            subTaskIds: [],
            timeSpent: 0,
            doneOn: null,
            dueDay: this.todayContext ? this.today : null,
            dueWithTime: null,
            created: this.now,
            updated: this.now,
        };
        this.shortSyntax(task, data.title);
        this.tasks.set(task.id, task);
        return Promise.resolve(task.id);
    }

    updateTask(id: string, changes: SpTaskChanges): Promise<void> {
        this.calls.push({ method: 'updateTask', args: [id, changes] });
        const task = this.tasks.get(id) ?? this.archive.get(id);
        if (task === undefined) {
            return Promise.reject(new Error(`No task ${id}`));
        }
        const keys = Object.keys(changes);
        if (keys.length === 1 && keys[0] === 'title' && changes.title !== undefined) {
            this.shortSyntax(task, changes.title);
        } else {
            Object.assign(task, changes);
        }
        if (changes.isDone === true) {
            task.doneOn = this.now;
            task.dueDay = null;
        }
        if (changes.isDone === false) {
            task.doneOn = null;
        }
        if (changes.dueDay !== undefined && changes.dueDay !== null) {
            task.dueWithTime = null;
        }
        task.updated = this.now;
        return Promise.resolve();
    }

    deleteTask(id: string): Promise<void> {
        this.calls.push({ method: 'deleteTask', args: [id] });
        this.tasks.delete(id);
        return Promise.resolve();
    }

    getAllProjects(): Promise<SpProject[]> {
        return Promise.resolve(this.projects.map((project) => ({ ...project })));
    }

    addProject(data: { title: string }): Promise<string> {
        this.calls.push({ method: 'addProject', args: [data] });
        const project = { id: this.id('project'), title: data.title };
        this.projects.push(project);
        return Promise.resolve(project.id);
    }

    getAllTags(): Promise<SpTag[]> {
        return Promise.resolve(this.tags.map((tag) => ({ ...tag })));
    }

    addTag(data: { title: string }): Promise<string> {
        this.calls.push({ method: 'addTag', args: [data] });
        const tag = { id: this.id('tag'), title: data.title };
        this.tags.push(tag);
        return Promise.resolve(tag.id);
    }

    task(id: string): SpTask {
        const task = this.tasks.get(id) ?? this.archive.get(id);
        if (task === undefined) {
            throw new Error(`No task ${id}`);
        }
        return task;
    }

    byNote(item: string): SpTask | undefined {
        return [...this.tasks.values(), ...this.archive.values()].find((task) => (task.notes ?? '').includes(`<!-- injust:${item} -->`));
    }

    tick(id: string, at = this.now): void {
        const task = this.task(id);
        task.isDone = true;
        task.doneOn = at;
        task.dueDay = null;
        task.updated = at;
    }

    untick(id: string, at = this.now): void {
        const task = this.task(id);
        task.isDone = false;
        task.doneOn = null;
        task.updated = at;
    }

    replan(id: string, day: string): void {
        this.task(id).dueDay = day;
    }

    time(id: string, at: number): void {
        const task = this.task(id);
        task.dueWithTime = at;
        task.dueDay = null;
    }

    finishDay(id: string): void {
        const task = this.task(id);
        this.tasks.delete(id);
        this.archive.set(id, task);
    }

    remove(id: string): void {
        this.tasks.delete(id);
    }

    removeProject(id: string): void {
        const at = this.projects.findIndex((project) => project.id === id);
        this.projects.splice(at, 1);
        for (const task of [...this.tasks.values()]) {
            if (task.projectId === id) {
                this.tasks.delete(task.id);
            }
        }
    }

    callsOf(method: string): unknown[][] {
        return this.calls.filter((call) => call.method === method).map((call) => call.args);
    }
}

export class FakeFiles implements FilePort {
    feedText: string | null = null;
    journalText: string | null = null;
    writes = 0;
    private mtime = 1;

    setFeed(feed: TaskFeed | string | null): void {
        this.feedText = feed === null ? null : typeof feed === 'string' ? feed : JSON.stringify(feed);
        this.mtime += 1;
    }

    statFeed(): Promise<FileStamp | null> {
        return Promise.resolve(this.feedText === null ? null : { size: this.feedText.length, mtimeMs: this.mtime });
    }

    readFeed(): Promise<string | null> {
        return Promise.resolve(this.feedText);
    }

    writeJournal(text: string): Promise<void> {
        this.journalText = text;
        this.writes += 1;
        return Promise.resolve();
    }

    journal(): TaskJournal | null {
        return this.journalText === null ? null : (JSON.parse(this.journalText) as TaskJournal);
    }
}

export class FakeUi implements UiPort {
    readonly snacks: string[] = [];
    readonly asked: string[] = [];
    answers: boolean[] = [];

    snack(message: string): void {
        this.snacks.push(message);
    }

    askSkip(title: string): Promise<boolean> {
        this.asked.push(title);
        return Promise.resolve(this.answers.shift() ?? false);
    }
}

export const INSTANCE = '01JA2Z5Q6M8N0P2R4T6V8X0Z2B';

export function feedItem(id: string, overrides: Partial<TaskFeedItem> = {}): TaskFeedItem {
    return {
        id,
        kind: id.startsWith('stage:') ? 'stage' : id.startsWith('post:') ? 'post' : 'step',
        rev: 'r1',
        title: `Title of ${id}`,
        due: '2027-07-05',
        tags: ['Untitled EP'],
        block: `Untitled EP, due Mon 5 Jul (D−5).`,
        ...overrides,
    };
}

export function feedOf(
    options: {
        seq?: number;
        open?: TaskFeedItem[];
        closed?: TaskFeedClosed[];
        epoch?: string | null;
        appliedThrough?: number;
        refused?: TaskFeed['journal']['refused'];
        instance?: string;
        state?: TaskFeed['state'];
        version?: number;
        today?: string;
    } = {},
): TaskFeed {
    return {
        format: TASK_FEED_FORMAT,
        version: options.version ?? 1,
        instance: options.instance ?? INSTANCE,
        seq: options.seq ?? 1,
        generatedAt: '2027-07-01T07:00:00.000Z',
        today: options.today ?? '2027-07-01',
        language: 'en',
        state: options.state ?? 'on',
        journal: { epoch: options.epoch ?? null, appliedThrough: options.appliedThrough ?? 0, refused: options.refused ?? [] },
        open: options.open ?? [],
        closed: options.closed ?? [],
    };
}
