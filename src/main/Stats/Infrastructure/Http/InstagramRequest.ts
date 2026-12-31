export const INSTAGRAM_TIMEOUT_MS = 15_000;

export const InstagramRequest = {
    get(url: string, token: string, signal?: AbortSignal): Promise<Response> {
        return fetch(url, {
            method: 'GET',
            headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
            redirect: 'manual',
            cache: 'no-store',
            credentials: 'omit',
            signal: AbortSignal.any([AbortSignal.timeout(INSTAGRAM_TIMEOUT_MS), ...(signal === undefined ? [] : [signal])]),
        });
    },
};
