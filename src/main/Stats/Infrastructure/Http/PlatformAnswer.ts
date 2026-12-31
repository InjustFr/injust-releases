import { boundedAnswer } from '../../../Shared/Infrastructure/Http/BoundedAnswer';
import { StatsPlatformFailed } from '../../Domain/Exception/StatsPlatformFailed';
import { StatsFailure } from '../../Domain/StatsFailure';

const ANSWER_MAX_BYTES = 4 * 1024 * 1024;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

export const incomplete = (): StatsPlatformFailed => new StatsPlatformFailed(StatsFailure.Incomplete);

export function record(value: unknown): Record<string, unknown> {
    if (!isRecord(value)) {
        throw incomplete();
    }
    return value;
}

export function list(value: unknown): unknown[] {
    if (!Array.isArray(value)) {
        throw incomplete();
    }
    return value;
}

export function text(value: unknown): string {
    if (typeof value !== 'string' || value === '') {
        throw incomplete();
    }
    return value;
}

export function parsed(body: string): unknown {
    try {
        return JSON.parse(body) as unknown;
    } catch {
        return null;
    }
}

export async function answerOf(request: Promise<Response>): Promise<{ status: number; answer: unknown }> {
    try {
        const response = await request;
        const body = await boundedAnswer(response, ANSWER_MAX_BYTES);
        return { status: response.status, answer: body === null ? null : parsed(body) };
    } catch {
        throw new StatsPlatformFailed(StatsFailure.Offline);
    }
}
