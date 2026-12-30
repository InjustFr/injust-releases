import { describe, expect, it } from 'vitest';
import { devCsp, productionCsp, productionCspHeader } from '../../../../src/main/Shared/Presentation/Protocol/ContentSecurityPolicy';
import { RendererPath } from '../../../../src/main/Shared/Presentation/Protocol/RendererPath';
import { WINDOW_SIZE, WindowBounds } from '../../../../src/main/Shared/Presentation/Window/WindowBounds';
import { CommandQueue } from '../../../../src/main/Shared/Presentation/Ipc/CommandQueue';

const AREA = { x: 0, y: 25, width: 1512, height: 920 };

describe('WindowBounds', () => {
    it('keeps bounds that fit a display', () => {
        expect(WindowBounds.fit({ x: 100, y: 100, width: 1280, height: 820 }, [AREA])).toEqual({
            x: 100,
            y: 100,
            width: 1280,
            height: 820,
        });
    });

    it('drops bounds on a display that is gone', () => {
        expect(WindowBounds.fit({ x: 4000, y: 100, width: 1280, height: 820 }, [AREA])).toBeNull();
        expect(WindowBounds.fit(null, [AREA])).toBeNull();
    });

    it('clamps to the minimum size and into the work area', () => {
        expect(WindowBounds.fit({ x: 1400, y: 10, width: 300, height: 200 }, [AREA])).toEqual({
            x: AREA.width - WINDOW_SIZE.minWidth,
            y: 25,
            width: WINDOW_SIZE.minWidth,
            height: WINDOW_SIZE.minHeight,
        });
    });
});

describe('RendererPath', () => {
    const root = '/app/out/renderer';

    it('maps app://renderer/ to files inside the renderer folder', () => {
        expect(RendererPath.resolve(root, 'app://renderer/')).toBe('/app/out/renderer/index.html');
        expect(RendererPath.resolve(root, 'app://renderer/index.html')).toBe('/app/out/renderer/index.html');
        expect(RendererPath.resolve(root, 'app://renderer/assets/index-abc.js')).toBe('/app/out/renderer/assets/index-abc.js');
        expect(RendererPath.resolve(root, 'app://renderer/assets/a%20b.css')).toBe('/app/out/renderer/assets/a b.css');
    });

    it('refuses other hosts and paths escaping the folder', () => {
        expect(RendererPath.resolve(root, 'app://other/index.html')).toBeNull();
        expect(RendererPath.resolve(root, 'app://renderer/%2e%2e/main/index.js')).toBe('/app/out/renderer/main/index.js');
        expect(RendererPath.resolve(root, 'app://renderer/..%2f..%2fpackage.json')).toBeNull();
        expect(RendererPath.resolve(root, 'app://renderer/%E0%A4%A')).toBeNull();
        expect(RendererPath.resolve(root, 'injust-media://renderer/index.html')).toBeNull();
    });
});

describe('ContentSecurityPolicy', () => {
    const PRODUCTION =
        "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' injust-media: data:; " +
        "media-src injust-media:; font-src 'self'; connect-src 'self' injust-media:; object-src 'none'; base-uri 'none'; " +
        "form-action 'none'";

    it('lets the page load only the app itself and linked media, never the network', () => {
        expect(productionCsp()).toBe(PRODUCTION);
    });

    it('adds frame-ancestors only to the header, where it applies', () => {
        expect(productionCspHeader()).toBe(`${PRODUCTION}; frame-ancestors 'none'`);
    });

    it('opens the dev server only for scripts and connections in the dev policy', () => {
        expect(devCsp()).toBe(
            PRODUCTION.replace("script-src 'self'", "script-src 'self' http://localhost:5173 ws://localhost:5173").replace(
                "connect-src 'self' injust-media:",
                "connect-src 'self' injust-media: http://localhost:5173 ws://localhost:5173",
            ),
        );
    });
});

describe('CommandQueue', () => {
    it('runs work one at a time in order, even after a failure', async () => {
        const queue = new CommandQueue();
        const order: string[] = [];
        const slow = queue.enqueue(async () => {
            await new Promise((resolve) => setTimeout(resolve, 20));
            order.push('slow');
            return 1;
        });
        const failing = queue.enqueue(() => {
            order.push('failing');
            throw new Error('boom');
        });
        const fast = queue.enqueue(() => {
            order.push('fast');
            return 3;
        });
        await expect(slow).resolves.toBe(1);
        await expect(failing).rejects.toThrow('boom');
        await expect(fast).resolves.toBe(3);
        expect(order).toEqual(['slow', 'failing', 'fast']);
    });
});
