import { createServer } from 'node:http';
import type { SignInListener, SignInListening } from '../../Application/SignIn';

const PATH = '/oauth-callback';

export interface SignInPages {
    readonly language: string;
    readonly title: string;
    readonly done: string;
    readonly refused: string;
    readonly rejected: string;
}

const escaped = (text: string): string => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

export class LoopbackSignInServer implements SignInListener {
    constructor(private readonly pages: () => SignInPages) {}

    async listen(state: string): Promise<SignInListening> {
        const pages = this.pages();
        let answered = false;
        let settle: (answer: { code: string } | null) => void = () => undefined;
        const answer = new Promise<{ code: string } | null>((resolve) => {
            settle = resolve;
        });
        let host = '';
        const server = createServer((request, response) => {
            const url = URL.parse(request.url ?? '', `http://${host}`);
            const code = url?.searchParams.get('code') ?? null;
            const refused = url?.searchParams.has('error') === true;
            const accepted =
                !answered &&
                request.method === 'GET' &&
                request.headers.host === host &&
                url?.pathname === PATH &&
                url.searchParams.get('state') === state &&
                (refused || (code !== null && code !== ''));
            const message = accepted ? (refused ? pages.refused : pages.done) : pages.rejected;
            response.writeHead(accepted ? 200 : 400, {
                'Content-Type': 'text/html; charset=utf-8',
                'Content-Security-Policy': "default-src 'none'",
                'Referrer-Policy': 'no-referrer',
                'Cache-Control': 'no-store',
                Connection: 'close',
            });
            const page = `<!doctype html><html lang="${pages.language}"><meta charset="utf-8"><title>${escaped(pages.title)}</title><p>${escaped(message)}</p></html>`;
            if (!accepted) {
                response.end(page);
                return;
            }
            answered = true;
            server.close();
            response.end(page, () => {
                server.closeAllConnections();
                settle(refused || code === null ? null : { code });
            });
        });
        await new Promise<void>((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', resolve);
        });
        const address = server.address();
        host = `127.0.0.1:${String(typeof address === 'object' ? address?.port : '')}`;
        return {
            redirectUri: `http://${host}${PATH}`,
            answer,
            close: () => {
                server.close();
                server.closeAllConnections();
            },
        };
    }
}
