export const TIKTOK_TIMEOUT_MS = 15_000;

const send = (url: string, init: RequestInit, signal: AbortSignal | undefined): Promise<Response> =>
    fetch(url, {
        ...init,
        method: 'POST',
        redirect: 'manual',
        cache: 'no-store',
        credentials: 'omit',
        signal: AbortSignal.any([AbortSignal.timeout(TIKTOK_TIMEOUT_MS), ...(signal === undefined ? [] : [signal])]),
    });

export const TiktokRequest = {
    token(url: string, form: Readonly<Record<string, string>>, signal?: AbortSignal): Promise<Response> {
        return send(url, { headers: { Accept: 'application/json' }, body: new URLSearchParams(form) }, signal);
    },

    list(url: string, token: string, body: Readonly<Record<string, number>>, signal?: AbortSignal): Promise<Response> {
        const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' };
        return send(url, { headers, body: JSON.stringify(body) }, signal);
    },
};
