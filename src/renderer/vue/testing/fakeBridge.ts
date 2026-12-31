import { installApi, type useApi } from '../application/useApi';

export type Answer = (request: unknown) => unknown;

export class Refusal {
    constructor(readonly type: string) {}
}

export interface FakeBridge {
    api: ReturnType<typeof useApi>;
    sent: [string, unknown][];
    answers: Record<string, Answer>;
    of: (channel: string) => unknown[];
}

export function fakeBridge(answers: Record<string, Answer> = {}): FakeBridge {
    const sent: [string, unknown][] = [];
    const bridge: Omit<FakeBridge, 'api'> = {
        sent,
        answers,
        of: (channel) => sent.filter(([name]) => name === channel).map(([, request]) => request),
    };
    const api = installApi(
        {
            invoke: (async (channel: string, request: unknown) => {
                sent.push([channel, request]);
                const data = await answers[channel]?.(request);
                return data instanceof Refusal ? { ok: false, error: { type: data.type, params: {}, violations: [] } } : { ok: true, data };
            }) as never,
        },
        { t: () => 'Refused', te: () => true, day: (iso) => iso },
    );
    return { ...bridge, api };
}

export function deferred(): { promise: Promise<unknown>; resolve: (value: unknown) => void } {
    let resolve: (value: unknown) => void = () => undefined;
    const promise = new Promise<unknown>((done) => {
        resolve = done;
    });
    return { promise, resolve };
}
