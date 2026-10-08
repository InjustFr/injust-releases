import type { LinkedMedia } from '../../Application/Library/OpenLinkedMedia/OpenLinkedMediaHandler';
import { NotAPlayableFile } from '../../Domain/Library/Exception/NotAPlayableFile';
import { isId, type Id } from '../../Domain/Shared/Id';
import { RangeResponse } from './RangeResponse';

export const MEDIA_SCHEME = 'injust-media';
export const MEDIA_HOST = 'link';

export interface LinkedMediaSource {
    handle(id: Id<'FileLink'>): Promise<LinkedMedia>;
}

const status = (code: number, origin: string | null): Response =>
    new Response(null, {
        status: code,
        headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...corsHeaders(origin) },
    });

function corsHeaders(origin: string | null): Record<string, string> {
    return origin === null ? {} : { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
}

function withCors(response: Response, origin: string | null): Response {
    for (const [name, value] of Object.entries(corsHeaders(origin))) {
        response.headers.set(name, value);
    }
    return response;
}

export interface MediaRequestInit {
    readonly url: string;
    readonly method: string;
    readonly range: string | null;
    readonly origin: string | null;
}

const ORIGIN = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]+/iu;

export const MediaRequest = {
    originOf(url: string): string {
        return ORIGIN.exec(url)?.[0] ?? url;
    },

    linkId(url: string): Id<'FileLink'> | null {
        let parsed: URL;
        try {
            parsed = new URL(url);
        } catch {
            return null;
        }
        if (parsed.protocol !== `${MEDIA_SCHEME}:` || parsed.host !== MEDIA_HOST || parsed.search !== '' || parsed.hash !== '') {
            return null;
        }
        const id = parsed.pathname.replace(/^\//u, '');
        return isId(id) ? (id as Id<'FileLink'>) : null;
    },

    async respond(request: MediaRequestInit, source: LinkedMediaSource, trustedOrigins: readonly string[] = []): Promise<Response> {
        const origin = request.origin !== null && trustedOrigins.includes(request.origin) ? request.origin : null;
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            return status(405, origin);
        }
        const id = MediaRequest.linkId(request.url);
        if (id === null) {
            return status(404, origin);
        }
        let media: LinkedMedia;
        try {
            media = await source.handle(id);
        } catch (error) {
            return status(error instanceof NotAPlayableFile ? 415 : 404, origin);
        }
        if (request.method === 'HEAD') {
            const head = RangeResponse.build(request.range, media.size, media.contentType, () => new ReadableStream<Uint8Array>());
            return withCors(new Response(null, { status: head.status, headers: head.headers }), origin);
        }
        return withCors(
            RangeResponse.build(request.range, media.size, media.contentType, (start, end) => media.open(start, end)),
            origin,
        );
    },
};
