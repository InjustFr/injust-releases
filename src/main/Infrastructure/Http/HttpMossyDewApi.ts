import type {
    MossyDewApi,
    MossyDewChanges,
    MossyDewDeletion,
    MossyDewOperation,
    MossyDewResult,
    MossyDewTask,
} from '../../Application/Tasks/MossyDewApi';
import { Instant } from '../../Domain/Shared/Instant';
import { MossyDewRefusedToken } from '../../Domain/Tasks/Exception/MossyDewRefusedToken';
import { MossyDewUnreachable } from '../../Domain/Tasks/Exception/MossyDewUnreachable';
import { MossyDewRequest, type MossyDewEndpoint } from './MossyDewRequest';

export const MOSSYDEW_ANSWER_MAX_BYTES = 16 * 1024 * 1024;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function record(value: unknown): Record<string, unknown> {
    if (!isRecord(value)) {
        throw new MossyDewUnreachable();
    }
    return value;
}

function list(value: unknown): unknown[] {
    if (!Array.isArray(value)) {
        throw new MossyDewUnreachable();
    }
    return value;
}

function text(value: unknown, max: number): string {
    if (typeof value !== 'string' || value.length === 0 || value.length > max) {
        throw new MossyDewUnreachable();
    }
    return value;
}

const textOrNull = (value: unknown, max: number): string | null => (value === null ? null : text(value, max));

const instant = (value: unknown): Instant => Instant.of(text(value, 40));

const instantOrNull = (value: unknown): Instant | null => (value === null ? null : instant(value));

function taskOf(raw: unknown): MossyDewTask {
    const task = record(raw);
    if (typeof task['done'] !== 'boolean') {
        throw new MossyDewUnreachable();
    }
    return {
        id: text(task['id'], 64),
        done: task['done'],
        completedAt: instantOrNull(task['completedAt']),
        updatedAt: instant(task['updatedAt']),
        externalId: textOrNull(task['externalId'], 99),
        externalRevision: textOrNull(task['externalRevision'], 16),
    };
}

function deletionOf(raw: unknown): MossyDewDeletion {
    const deletion = record(raw);
    return {
        id: text(deletion['id'], 64),
        deletedAt: instant(deletion['deletedAt']),
        completedAt: instantOrNull(deletion['completedAt']),
    };
}

export class HttpMossyDewApi implements MossyDewApi {
    constructor(private readonly endpoint: () => MossyDewEndpoint | null) {}

    changes(since: string | null): Promise<MossyDewChanges> {
        const query = since === null ? '' : `?since=${encodeURIComponent(since)}`;
        return this.call({ method: 'GET' }, `/api/v1/tasks/changes${query}`, (answer) => ({
            changed: list(answer['changed']).map(taskOf),
            deleted: list(answer['deleted']).map(deletionOf),
            cursor: text(answer['cursor'], 64),
        }));
    }

    createProject(name: string, color: string): Promise<string> {
        return this.call({ method: 'POST', body: JSON.stringify({ name, color }) }, '/api/v1/projects', (answer) => text(answer['id'], 64));
    }

    batch(operations: readonly MossyDewOperation[]): Promise<MossyDewResult[]> {
        return this.call({ method: 'POST', body: JSON.stringify({ operations }) }, '/api/v1/tasks/batch', (answer) => {
            const results = list(answer['results']);
            if (results.length !== operations.length) {
                throw new MossyDewUnreachable();
            }
            return results.map((raw) => {
                const result = record(raw);
                if (typeof result['status'] !== 'number') {
                    throw new MossyDewUnreachable();
                }
                const task = result['task'] ?? null;
                return { status: result['status'], task: task === null ? null : taskOf(task) };
            });
        });
    }

    private async call<T>(
        init: { method: 'GET' | 'POST'; body?: string },
        path: string,
        read: (answer: Record<string, unknown>) => T,
    ): Promise<T> {
        const endpoint = this.endpoint();
        if (endpoint === null) {
            throw new MossyDewUnreachable();
        }
        try {
            const response = await MossyDewRequest.send(endpoint, path, init);
            if (!response.ok) {
                await response.body?.cancel();
                throw MossyDewRequest.refused(response) ? new MossyDewRefusedToken() : new MossyDewUnreachable();
            }
            return read(record(JSON.parse(await this.bounded(response))));
        } catch (error) {
            throw error instanceof MossyDewRefusedToken ? error : new MossyDewUnreachable();
        }
    }

    private async bounded(response: Response): Promise<string> {
        if (response.body === null) {
            return '';
        }
        if (Number(response.headers.get('content-length') ?? 0) > MOSSYDEW_ANSWER_MAX_BYTES) {
            await response.body.cancel();
            throw new MossyDewUnreachable();
        }
        const reader: ReadableStreamDefaultReader<Uint8Array> = response.body.getReader();
        const chunks: Uint8Array[] = [];
        let length = 0;
        for (;;) {
            const { done, value } = await reader.read();
            if (done) {
                return Buffer.concat(chunks).toString('utf8');
            }
            length += value.byteLength;
            if (length > MOSSYDEW_ANSWER_MAX_BYTES) {
                await reader.cancel();
                throw new MossyDewUnreachable();
            }
            chunks.push(value);
        }
    }
}
