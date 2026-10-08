import { describe, expect, it } from 'vitest';

const sources = {
    ...import.meta.glob<string>(['../**/*.vue', '../**/*.ts', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }),
    ...import.meta.glob<string>('../styles/*.css', { query: '?raw', import: 'default', eager: true }),
};

const HEX_ALLOWED = [/\/styles\/tokens\.css$/, /\/useTheme\.ts$/];
const HEX = /#[0-9a-fA-F]{3,8}\b/;

const withoutSvg = (source: string): string => source.replace(/<svg[\s\S]*?<\/svg>/g, '');
const styles = (path: string, source: string): string =>
    path.endsWith('.css') ? source : [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1] ?? '').join('\n');

describe('renderer conventions', () => {
    it('scans the renderer sources', () => {
        expect(Object.keys(sources).length).toBeGreaterThan(20);
    });

    it('uses rem, never px', () => {
        for (const [path, source] of Object.entries(sources)) {
            expect(source, path).not.toMatch(/\d+px\b/);
        }
    });

    it('takes colours from tokens only, except in SVG drawings', () => {
        for (const [path, source] of Object.entries(sources)) {
            if (HEX_ALLOWED.some((pattern) => pattern.test(path))) {
                continue;
            }
            expect(withoutSvg(source), path).not.toMatch(HEX);
        }
    });

    it('has no template or CSS comments', () => {
        for (const [path, source] of Object.entries(sources)) {
            expect(source, path).not.toContain('<!--');
            expect(styles(path, source), path).not.toContain('/*');
        }
    });

    it('turns every looping spinner into a static state under reduced motion (§7.2)', () => {
        for (const [path, source] of Object.entries(sources)) {
            const css = styles(path, source);
            const spinners = [...css.matchAll(/\.([\w-]+)\s*\{[^}]*animation:[^;}]*infinite/gu)].map((match) => match[1] ?? '');
            for (const spinner of spinners) {
                const reduced = css.split('@media (prefers-reduced-motion: reduce)').slice(1).join('\n');
                expect(reduced, `${path} .${spinner}`).toMatch(new RegExp(`\\.${spinner}\\s*\\{[^}]*display:\\s*none`, 'u'));
            }
        }
    });
});
