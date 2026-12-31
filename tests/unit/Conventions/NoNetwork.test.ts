import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../../', import.meta.url).pathname;
const PLUGIN = join(ROOT, 'integrations', 'super-productivity');

const NETWORK_CODE = [
    /\bfetch\s*\(/u,
    /XMLHttpRequest/u,
    /WebSocket/u,
    /EventSource/u,
    /['"](node:)?(net|http|https|http2|dgram|tls)['"]/u,
];
const URL_PATTERNS = [/\bhttps?:\/\//u, /["'`(=]\s*\/\/[\w.-]/u];
const ALLOWED_FETCH: Readonly<Record<string, string>> = {
    'src/renderer/vue/infrastructure/player/audioDevice.ts': 'level matching reads linked files through injust-media://',
    'src/main/Shared/Presentation/Protocol/AppProtocol.ts': 'the app:// protocol serves the renderer bundle from disk',
    'src/main/Tasks/Infrastructure/Http/MossyDewRequest.ts':
        'the MossyDew target (T14) talks only to the address Louis entered, only while it is on',
    'src/main/Stats/Infrastructure/Http/InstagramRequest.ts': 'Instagram is asked for figures only while it is connected',
    'src/main/Stats/Infrastructure/Http/GoogleRequest.ts': 'Google is asked only while YouTube is connecting or connected',
    'src/main/Stats/Infrastructure/Http/TiktokRequest.ts': 'TikTok is asked only while TikTok is connecting or connected',
};
const ALLOWED_SERVER = 'src/main/Stats/Infrastructure/Http/LoopbackSignInServer.ts';

function sources(folder: string, pattern: RegExp): string[] {
    return readdirSync(join(ROOT, folder), { recursive: true, encoding: 'utf8' })
        .filter((name) => pattern.test(name) && !name.endsWith('.test.ts') && !name.includes('node_modules'))
        .map((name) => join(folder, name));
}

describe('no network (hard constraint 1, §10.9)', () => {
    it('finds no network call in the app or the plugin, outside the two local protocol reads and the MossyDew target', () => {
        const files = [...sources('src', /\.(ts|vue)$/u), ...sources('integrations', /\.(ts|html)$/u)];
        expect(files.length).toBeGreaterThan(100);
        const offenders = files.flatMap((file) => {
            const text = readFileSync(join(ROOT, file), 'utf8');
            return NETWORK_CODE.filter((pattern) => pattern.test(text))
                .filter((pattern) => !(pattern.source.includes('fetch') && ALLOWED_FETCH[file] !== undefined))
                .filter((pattern) => !(pattern.source.includes('https|http2') && file === ALLOWED_SERVER))
                .map((pattern) => `${file}: ${pattern.source}`);
        });
        expect(offenders).toEqual([]);
    });

    it('lets the plugin panel, manifest and code load nothing remote', () => {
        const files = [
            join(PLUGIN, 'index.html'),
            join(PLUGIN, 'manifest.json'),
            ...sources('integrations/super-productivity/src', /\.ts$/u).map((file) => join(ROOT, file)),
            join(ROOT, 'out', 'sp-plugin', 'build', 'plugin.js'),
        ].filter((file) => existsSync(file));
        expect(files.length).toBeGreaterThan(5);
        for (const file of files) {
            const text = readFileSync(file, 'utf8');
            for (const pattern of URL_PATTERNS) {
                expect(pattern.test(text), `${file}: ${pattern.source}`).toBe(false);
            }
        }
    });
});
