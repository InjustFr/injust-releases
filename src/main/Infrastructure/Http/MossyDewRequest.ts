export interface MossyDewEndpoint {
    readonly url: string;
    readonly token: string;
}

export const MOSSYDEW_FEED_PATH = '/integrations/injust/feed';
export const MOSSYDEW_JOURNAL_PATH = '/integrations/injust/journal';
export const MOSSYDEW_TIMEOUT_MS = 10_000;

export const MossyDewRequest = {
    send(endpoint: MossyDewEndpoint, path: string, init: { method: 'GET' | 'PUT'; body?: string }): Promise<Response> {
        return fetch(`${endpoint.url}${path}`, {
            method: init.method,
            body: init.body ?? null,
            headers: {
                Authorization: `Bearer ${endpoint.token}`,
                Accept: 'application/json',
                ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
            },
            redirect: 'manual',
            cache: 'no-store',
            credentials: 'omit',
            signal: AbortSignal.timeout(MOSSYDEW_TIMEOUT_MS),
        });
    },

    refused(response: Response): boolean {
        return response.status === 401 || response.status === 403;
    },
};
