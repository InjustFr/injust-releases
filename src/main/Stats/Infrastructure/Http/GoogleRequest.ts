export const GOOGLE_TIMEOUT_MS = 15_000;

const send = (url: string, init: RequestInit, signal: AbortSignal | undefined): Promise<Response> =>
    fetch(url, {
        ...init,
        redirect: 'manual',
        cache: 'no-store',
        credentials: 'omit',
        signal: AbortSignal.any([AbortSignal.timeout(GOOGLE_TIMEOUT_MS), ...(signal === undefined ? [] : [signal])]),
    });

export const GoogleRequest = {
    get(url: string, token: string, signal?: AbortSignal): Promise<Response> {
        return send(url, { method: 'GET', headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } }, signal);
    },

    token(url: string, form: Readonly<Record<string, string>>, signal?: AbortSignal): Promise<Response> {
        return send(url, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams(form) }, signal);
    },
};
