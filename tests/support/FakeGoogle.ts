import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeVideo {
    id: string;
    title: string;
    publishedAt: string;
    duration?: string;
    privacy?: string;
    creatorContentType?: string | null;
    figures?: Record<string, number> | null;
}

export interface Fault {
    status: number;
    error?: string;
    reason?: string;
}

const SCOPES = 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly';

export class FakeGoogle {
    videos: FakeVideo[] = [];
    scope = SCOPES;
    channel = true;
    rotated: string | null = null;
    readonly faults = new Map<string, Fault>();
    readonly received: { method: string; path: string; query: URLSearchParams; form: URLSearchParams }[] = [];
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
        const form = new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
        const query = url.searchParams;
        this.received.push({ method: request.method ?? '', path: url.pathname, query, form });
        const send = (status: number, body: unknown): void => {
            response.writeHead(status, { 'Content-Type': 'application/json' });
            response.end(JSON.stringify(body));
        };
        const fault = this.faults.get(url.pathname);
        if (fault !== undefined) {
            send(fault.status, url.pathname === '/token' ? { error: fault.error } : { error: { errors: [{ reason: fault.reason }] } });
            return;
        }
        if (url.pathname === '/token') {
            send(200, {
                access_token: 'access',
                scope: this.scope,
                ...(form.get('grant_type') === 'authorization_code' ? { refresh_token: 'renewal' } : {}),
                ...(this.rotated === null ? {} : { refresh_token: this.rotated }),
            });
        } else if (url.pathname === '/youtube/v3/channels') {
            send(200, this.channel ? { items: [{ contentDetails: { relatedPlaylists: { uploads: 'uploads' } } }] } : {});
        } else if (url.pathname === '/youtube/v3/playlistItems') {
            const from = Number(query.get('pageToken') ?? 0);
            const to = from + Number(query.get('maxResults'));
            send(200, {
                items: this.videos.slice(from, to).map((video) => ({ contentDetails: { videoId: video.id } })),
                ...(to < this.videos.length ? { nextPageToken: String(to) } : {}),
            });
        } else if (url.pathname === '/youtube/v3/videos') {
            const ids = (query.get('id') ?? '').split(',');
            send(200, {
                items: this.videos
                    .filter((video) => ids.includes(video.id))
                    .map((video) => ({
                        id: video.id,
                        snippet: { title: video.title, publishedAt: video.publishedAt, liveBroadcastContent: 'none' },
                        contentDetails: { duration: video.duration ?? 'PT30S' },
                        status: { privacyStatus: video.privacy ?? 'public' },
                    })),
            });
        } else {
            this.report(query, send);
        }
    }

    private report(query: URLSearchParams, send: (status: number, body: unknown) => void): void {
        const ids = (query.get('filters') ?? '').replace('video==', '').split(',');
        const videos = this.videos.filter((video) => ids.includes(video.id));
        if (query.get('dimensions') === 'day,creatorContentType') {
            const type = videos[0]?.creatorContentType === undefined ? 'shorts' : videos[0].creatorContentType;
            send(200, {
                columnHeaders: [{ name: 'day' }, { name: 'creatorContentType' }, { name: 'views' }],
                rows: type === null ? [] : [['2026-10-01', type, 1]],
            });
            return;
        }
        const names = (query.get('metrics') ?? '').split(',');
        send(200, {
            columnHeaders: [{ name: 'video' }, ...names.map((name) => ({ name }))],
            rows: videos
                .filter((video) => video.figures !== null)
                .map((video) => [video.id, ...names.map((name) => video.figures?.[name] ?? null)])
                .slice(0, 200),
        });
    }
}
