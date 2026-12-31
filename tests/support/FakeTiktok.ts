import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeTiktokVideo {
    id: string;
    create_time: number;
    title?: string;
    video_description?: string;
    duration?: number;
    view_count?: number;
    like_count?: number;
    comment_count?: number;
    share_count?: number;
}

export interface TiktokFault {
    status: number;
    error: string;
}

export interface TiktokCall {
    method: string;
    path: string;
    query: URLSearchParams;
    body: string;
}

export class FakeTiktok {
    videos: FakeTiktokVideo[] = [];
    scope = 'video.list';
    rotated: string | null = null;
    repeatCursor = false;
    failPage: number | null = null;
    readonly faults = new Map<string, TiktokFault>();
    readonly received: TiktokCall[] = [];
    private readonly server: Server;

    constructor() {
        this.server = createServer((request, response) => {
            void this.answer(request, response);
        });
    }

    async start(): Promise<string> {
        await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
        return `http://127.0.0.1:${String((this.server.address() as AddressInfo).port)}`;
    }

    async stop(): Promise<void> {
        this.server.closeAllConnections();
        await new Promise<void>((resolve) =>
            this.server.close(() => {
                resolve();
            }),
        );
    }

    private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
        const url = new URL(request.url ?? '/', 'http://fake');
        const chunks: Buffer[] = [];
        for await (const chunk of request) {
            chunks.push(chunk as Buffer);
        }
        const body = Buffer.concat(chunks).toString('utf8');
        this.received.push({ method: request.method ?? '', path: url.pathname, query: url.searchParams, body });
        const send = (status: number, answer: unknown): void => {
            response.writeHead(status, { 'Content-Type': 'application/json' });
            response.end(JSON.stringify(answer));
        };
        const token = url.pathname === '/v2/oauth/token/';
        const fault = this.faults.get(url.pathname);
        if (fault !== undefined) {
            send(fault.status, token ? { error: fault.error } : { error: { code: fault.error } });
        } else if (token) {
            const authorization = new URLSearchParams(body).get('grant_type') === 'authorization_code';
            send(200, {
                access_token: 'access',
                scope: this.scope,
                ...(authorization ? { refresh_token: 'renewal' } : {}),
                ...(this.rotated === null ? {} : { refresh_token: this.rotated }),
            });
        } else {
            const { max_count: size, cursor = 0 } = JSON.parse(body) as { max_count: number; cursor?: number };
            if (this.failPage === cursor) {
                send(500, { error: { code: 'internal_error' } });
                return;
            }
            const next = cursor + size;
            send(200, {
                data: {
                    videos: this.videos.slice(cursor, next),
                    cursor: this.repeatCursor ? size : next,
                    has_more: this.repeatCursor || next < this.videos.length,
                },
                error: { code: 'ok' },
            });
        }
    }
}
