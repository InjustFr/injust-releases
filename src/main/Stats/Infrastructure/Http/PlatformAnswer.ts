import { StatsPlatformFailed } from '../../Domain/Exception/StatsPlatformFailed';
import { StatsFailure } from '../../Domain/StatsFailure';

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
