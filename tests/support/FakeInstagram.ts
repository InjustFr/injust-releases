import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeReel {
    id: string;
    caption: string;
    timestamp: string;
    type?: string;
    figures?: Record<string, number> | null;
}

export type Fault = 'drop' | { status: number; code?: number };

export class FakeInstagram {
    reels: FakeReel[] = [];
    pageSize = 50;
    renewed: { token: string; expiresIn: number } = { token: 'renewed-token', expiresIn: 60 * 86_400 };
    readonly valid = new Set<string>(['good-token']);
    readonly faults = new Map<string, Fault>();
    readonly received: { path: string; authorization: string | undefined }[] = [];
    hold: Promise<void> | null = null;
    private readonly server: Server;

    constructor() {
        this.server = createServer((request, response) => {
            void this.answer(request.url ?? '/', request.headers.authorization, response);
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

    private async answer(address: string, authorization: string | undefined, response: ServerResponse): Promise<void> {
        const url = new URL(address, 'http://fake');
        this.received.push({ path: url.pathname, authorization });
        await this.hold;
        const send = (status: number, body: unknown): void => {
            response.writeHead(status, { 'Content-Type': 'application/json' });
            response.end(JSON.stringify(body));
        };
        const fault = this.faults.get(url.pathname);
        if (fault === 'drop') {
            response.destroy();
            return;
        }
        if (fault !== undefined) {
            send(fault.status, { error: { code: fault.code } });
            return;
        }
        if (!this.valid.has(authorization?.replace('Bearer ', '') ?? '')) {
            send(401, { error: { code: 190 } });
            return;
        }
        if (url.pathname === '/me') {
            send(200, { user_id: '1' });
        } else if (url.pathname === '/refresh_access_token') {
            this.valid.add(this.renewed.token);
            send(200, { access_token: this.renewed.token, expires_in: this.renewed.expiresIn });
        } else if (url.pathname === '/me/media') {
            const from = Number(url.searchParams.get('after') ?? 0);
            const to = from + this.pageSize;
            send(200, {
                data: this.reels.slice(from, to).map((reel) => ({
                    id: reel.id,
                    caption: reel.caption,
                    timestamp: reel.timestamp,
                    media_type: reel.type ?? 'VIDEO',
                    media_product_type: reel.type === undefined ? 'REELS' : 'FEED',
                })),
                paging: { cursors: { after: String(to) }, ...(to < this.reels.length ? { next: 'ignored' } : {}) },
            });
        } else {
            const reel = this.reels.find((candidate) => url.pathname === `/${candidate.id}/insights`);
            if (reel?.figures === null || reel === undefined) {
                send(400, { error: { code: 100 } });
                return;
            }
            send(200, { data: Object.entries(reel.figures ?? {}).map(([name, value]) => ({ name, values: [{ value }] })) });
        }
    }
}
