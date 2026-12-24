import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeTask {
    id: string;
    title: string;
    notes: string | null;
    projectId: string | null;
    dueOn: string | null;
    done: boolean;
    completedAt: string | null;
    updatedAt: string;
    externalId: string | null;
    externalRevision: string | null;
}

export interface Tombstone {
    id: string;
    externalId: string | null;
    deletedAt: string;
    completedAt: string | null;
}

export interface Operation {
    op: string;
    id?: string;
    title?: string;
    notes?: string;
    projectId?: string;
    dueOn?: string | null;
    externalId?: string;
    externalRevision?: string;
}

export interface Received {
    readonly method: string;
    readonly path: string;
    readonly authorization: string | undefined;
    readonly operations: Operation[];
}

export type Kind = 'changes' | 'project' | 'batch';
export type Fault = 'drop-before' | 'drop-after' | 'hang' | { status: number; headers?: Record<string, string>; body?: string };

const OVERLAP_MS = 10_000;

export class FakeMossyDew {
    readonly received: Received[] = [];
    readonly tasks = new Map<string, FakeTask>();
    readonly tombstones: Tombstone[] = [];
    readonly projects: { id: string; name: string; color: string }[] = [];
    readonly faults = new Map<Kind, Fault>();
    refuseOperation: (operation: Operation) => number | null = () => null;
    readonly subtasked = new Set<string>();
    overlapMs = OVERLAP_MS;
    private readonly server: Server;
    private made = 0;

    constructor(
        private readonly token: string,
        private readonly now: () => string,
    ) {
        this.server = createServer((request, response) => {
            void this.answer(request, response);
        });
    }

    async start(): Promise<string> {
        await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
        return `http://127.0.0.1:${String((this.server.address() as AddressInfo).port)}`;
    }

    async stop(): Promise<void> {
        if (!this.server.listening) {
            return;
        }
        this.server.closeAllConnections();
        await new Promise<void>((resolve) =>
            this.server.close(() => {
                resolve();
            }),
        );
    }

    add(task: Partial<FakeTask> & { title: string }): FakeTask {
        const made: FakeTask = {
            id: `task-${String(++this.made).padStart(4, '0')}`,
            notes: null,
            projectId: null,
            dueOn: null,
            done: false,
            completedAt: null,
            updatedAt: this.now(),
            externalId: null,
            externalRevision: null,
            ...task,
        };
        this.tasks.set(made.id, made);
        return made;
    }

    of(externalId: string): FakeTask | null {
        return [...this.tasks.values()].find((task) => task.externalId === externalId) ?? null;
    }

    must(externalId: string): FakeTask {
        const task = this.of(externalId);
        if (task === null) {
            throw new Error(`No task for ${externalId}`);
        }
        return task;
    }

    shared(): Record<string, { title: string; done: boolean; dueOn: string | null; externalRevision: string | null }> {
        return Object.fromEntries(
            [...this.tasks.values()]
                .filter((task) => task.externalId !== null)
                .map((task) => [
                    task.externalId ?? '',
                    { title: task.title, done: task.done, dueOn: task.dueOn, externalRevision: task.externalRevision },
                ]),
        );
    }

    tick(externalId: string): void {
        const task = this.must(externalId);
        Object.assign(task, { done: true, completedAt: this.now(), updatedAt: this.now() });
    }

    untick(externalId: string): void {
        Object.assign(this.must(externalId), { done: false, completedAt: null, updatedAt: this.now() });
    }

    remove(externalId: string): void {
        this.delete(this.must(externalId));
    }

    operations(): Operation[] {
        return this.received.flatMap((request) => request.operations);
    }

    batches(): Received[] {
        return this.received.filter((request) => request.path === '/api/v1/tasks/batch');
    }

    private delete(task: FakeTask): void {
        this.tasks.delete(task.id);
        this.tombstones.push({ id: task.id, externalId: task.externalId, deletedAt: this.now(), completedAt: task.completedAt });
    }

    private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
        const chunks: Buffer[] = [];
        for await (const chunk of request) {
            chunks.push(chunk as Buffer);
        }
        const url = new URL(request.url ?? '', 'http://fake');
        const body = chunks.length === 0 ? {} : (JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>);
        this.received.push({
            method: request.method ?? '',
            path: url.pathname,
            authorization: request.headers.authorization,
            operations: (body['operations'] ?? []) as Operation[],
        });
        const reply = (status: number, value: unknown, headers: Record<string, string> = {}): void => {
            response.writeHead(status, { 'Content-Type': 'application/json', ...headers }).end(JSON.stringify(value));
        };
        if (request.headers.authorization !== `Bearer ${this.token}`) {
            reply(401, {});
            return;
        }
        const routes: Readonly<Record<string, [Kind, () => [number, unknown]]>> = {
            'GET /api/v1/tasks/changes': ['changes', () => [200, this.changes(url.searchParams.get('since'))]],
            'POST /api/v1/projects': ['project', () => [201, this.project(body as { name: string; color: string })]],
            'POST /api/v1/tasks/batch': [
                'batch',
                () => [200, { results: (body['operations'] as Operation[]).map((operation) => this.run(operation)) }],
            ],
        };
        const route = routes[`${request.method ?? ''} ${url.pathname}`];
        if (route === undefined) {
            reply(404, {});
            return;
        }
        const [kind, act] = route;
        const fault = this.faults.get(kind);
        if (fault === 'hang') {
            return;
        }
        if (fault === 'drop-before') {
            request.socket.destroy();
            return;
        }
        if (typeof fault === 'object') {
            response.writeHead(fault.status, fault.headers).end(fault.body ?? '');
            return;
        }
        const [status, value] = act();
        if (fault === 'drop-after') {
            request.socket.destroy();
            return;
        }
        reply(status, value);
    }

    private changes(since: string | null): unknown {
        const from = since === null ? 0 : Date.parse(since);
        return {
            changed: [...this.tasks.values()].filter((task) => Date.parse(task.updatedAt) >= from),
            deleted: since === null ? [] : this.tombstones.filter((tombstone) => Date.parse(tombstone.deletedAt) >= from),
            cursor: new Date(Date.parse(this.now()) - this.overlapMs).toISOString().replace('.000Z', '+00:00'),
        };
    }

    private project({ name, color }: { name: string; color: string }): unknown {
        const existing = this.projects.find((project) => project.name.toLowerCase() === name.toLowerCase());
        const project = existing ?? { id: `project-${String(this.projects.length + 1)}`, name, color };
        if (existing === undefined) {
            this.projects.push(project);
        }
        return project;
    }

    private run(operation: Operation): { status: number; task?: FakeTask | null } {
        const refused = this.refuseOperation(operation);
        if (refused !== null) {
            return { status: refused };
        }
        const { op, id, ...fields } = operation;
        if (op === 'create') {
            const existing = fields.externalId === undefined ? null : this.of(fields.externalId);
            return { status: 201, task: { ...(existing ?? this.add({ ...fields, title: fields.title ?? '' })) } };
        }
        const task = this.tasks.get(id ?? '');
        if (task === undefined) {
            return { status: 404 };
        }
        if (op === 'delete') {
            this.delete(task);
            return { status: 204, task: null };
        }
        if (op === 'complete') {
            if (task.done || this.subtasked.has(task.externalId ?? '')) {
                return { status: 422 };
            }
            Object.assign(task, { done: true, completedAt: this.now() });
        } else if (op === 'reopen') {
            Object.assign(task, { done: false, completedAt: null });
        } else {
            Object.assign(task, fields);
        }
        task.updatedAt = this.now();
        return { status: 200, task: { ...task } };
    }
}
