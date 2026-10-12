import type { TaskFeedStore } from '../../Application/Tasks/TaskFeedStore';
import { MossyDewRefusedToken } from '../../Domain/Tasks/Exception/MossyDewRefusedToken';
import { MossyDewUnreachable } from '../../Domain/Tasks/Exception/MossyDewUnreachable';
import { MOSSYDEW_FEED_PATH, MossyDewRequest, type MossyDewEndpoint } from './MossyDewRequest';

export class HttpTaskFeedStore implements TaskFeedStore {
    constructor(private readonly endpoint: () => MossyDewEndpoint | null) {}

    path(): string {
        return `${this.endpoint()?.url ?? ''}${MOSSYDEW_FEED_PATH}`;
    }

    async write(json: string): Promise<void> {
        const endpoint = this.endpoint();
        if (endpoint === null) {
            throw new MossyDewUnreachable();
        }
        let response: Response;
        try {
            response = await MossyDewRequest.send(endpoint, MOSSYDEW_FEED_PATH, { method: 'PUT', body: json });
        } catch {
            throw new MossyDewUnreachable();
        }
        await response.body?.cancel();
        if (MossyDewRequest.refused(response)) {
            throw new MossyDewRefusedToken();
        }
        if (response.status < 200 || response.status > 299) {
            throw new MossyDewUnreachable();
        }
    }
}
