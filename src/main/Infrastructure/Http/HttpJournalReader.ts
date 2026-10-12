import type { JournalRead, JournalReader } from '../../Application/Tasks/JournalReader';
import { JOURNAL_MAX_BYTES } from '../System/NodeJournalReader';
import { MOSSYDEW_JOURNAL_PATH, MossyDewRequest, type MossyDewEndpoint } from './MossyDewRequest';

export class HttpJournalReader implements JournalReader {
    private last: string | null = null;

    constructor(private readonly endpoint: () => MossyDewEndpoint | null) {}

    async read(): Promise<JournalRead> {
        const endpoint = this.endpoint();
        if (endpoint === null) {
            return this.settle({ type: 'missing' });
        }
        let response: Response;
        let text: string | null;
        try {
            response = await MossyDewRequest.send(endpoint, MOSSYDEW_JOURNAL_PATH, { method: 'GET' });
            if (response.status !== 200) {
                await response.body?.cancel();
            }
            text = response.status === 200 ? await this.bounded(response) : null;
        } catch {
            return this.settle({ type: 'failed', issue: 'unreachable' });
        }
        if (MossyDewRequest.refused(response)) {
            return this.settle({ type: 'failed', issue: 'token_refused' });
        }
        if (response.status !== 200) {
            return this.settle({ type: 'failed', issue: 'unreachable' });
        }
        if (text === null) {
            return this.settle({ type: 'missing' });
        }
        if (text === this.last) {
            return { type: 'unchanged' };
        }
        this.last = text;
        return { type: 'read', text };
    }

    private async bounded(response: Response): Promise<string | null> {
        if (response.body === null) {
            return '';
        }
        if (Number(response.headers.get('content-length') ?? 0) > JOURNAL_MAX_BYTES) {
            await response.body.cancel();
            return null;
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
            if (length > JOURNAL_MAX_BYTES) {
                await reader.cancel();
                return null;
            }
            chunks.push(value);
        }
    }

    private settle(read: JournalRead): JournalRead {
        this.last = null;
        return read;
    }
}
