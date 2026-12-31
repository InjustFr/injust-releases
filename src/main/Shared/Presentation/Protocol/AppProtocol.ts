import { net, type Protocol } from 'electron';
import { pathToFileURL } from 'node:url';
import { productionCspHeader } from './ContentSecurityPolicy';
import { APP_SCHEME, RendererPath } from './RendererPath';

const notFound = (): Response => new Response(null, { status: 404 });

export const AppProtocol = {
    register(protocol: Protocol, rendererDir: string): void {
        protocol.handle(APP_SCHEME, async (request) => {
            const file = RendererPath.resolve(rendererDir, request.url);
            if (file === null) {
                return notFound();
            }
            try {
                const response = await net.fetch(pathToFileURL(file).toString());
                if (!response.ok) {
                    return notFound();
                }
                const headers = new Headers(response.headers);
                headers.set('Content-Security-Policy', productionCspHeader());
                headers.set('X-Content-Type-Options', 'nosniff');
                return new Response(response.body, { status: response.status, headers });
            } catch {
                return notFound();
            }
        });
    },
};
