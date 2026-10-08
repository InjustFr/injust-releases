import type { Protocol } from 'electron';
import { MEDIA_SCHEME, MediaRequest, type LinkedMediaSource } from './MediaRequest';

export const MediaProtocol = {
    register(protocol: Protocol, source: LinkedMediaSource, trustedOrigins: readonly string[]): void {
        protocol.handle(MEDIA_SCHEME, (request) =>
            MediaRequest.respond(
                { url: request.url, method: request.method, range: request.headers.get('range'), origin: request.headers.get('origin') },
                source,
                trustedOrigins,
            ),
        );
    },
};
