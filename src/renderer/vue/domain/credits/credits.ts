import type { Licence } from '../../../../contract/channels';

export type LicenceKind = 'ofl' | 'isc' | 'mit' | 'apache' | 'public';

export interface Credit {
    id: string;
    name: string;
    licence: LicenceKind;
    url: string;
    packages: readonly string[];
    bundled: readonly Licence[];
}

const LICENCE_TEXT: Readonly<Record<Exclude<LicenceKind, 'public'>, string>> = {
    ofl: 'https://opensource.org/license/ofl-1-1',
    isc: 'https://opensource.org/license/isc-license-txt',
    mit: 'https://opensource.org/license/mit',
    apache: 'https://www.apache.org/licenses/LICENSE-2.0',
};

const credit = (
    id: string,
    name: string,
    licence: Exclude<LicenceKind, 'public'>,
    packages: readonly string[],
    bundled: readonly Licence[] = [],
): Credit => ({ id, name, licence, url: LICENCE_TEXT[licence], packages, bundled });

export const CREDITS: readonly Credit[] = [
    credit('jost', 'Jost', 'ofl', ['@fontsource-variable/jost']),
    credit('literata', 'Literata', 'ofl', ['@fontsource-variable/literata']),
    credit('lucide', 'Lucide', 'isc', ['@lucide/vue']),
    credit('vue', 'Vue', 'mit', ['vue', '@vue/']),
    credit('vueRouter', 'Vue Router', 'mit', ['vue-router']),
    credit('vueI18n', 'Vue I18n', 'mit', ['vue-i18n', '@intlify/']),
    credit('reka', 'Reka UI', 'mit', ['reka-ui']),
    credit('floatingUi', 'Floating UI', 'mit', ['@floating-ui/']),
    credit('vueuse', 'VueUse', 'mit', ['@vueuse/']),
    credit('internationalized', 'Internationalized', 'apache', ['@internationalized/']),
    credit('ariaHidden', 'aria-hidden', 'mit', ['aria-hidden']),
    credit('unjs', 'defu, ohash', 'mit', ['defu', 'ohash']),
    credit('draggable', 'vue-draggable-plus', 'mit', ['vue-draggable-plus']),
    credit('sortable', 'SortableJS', 'mit', ['sortablejs']),
    credit('valibot', 'Valibot', 'mit', ['valibot']),
    credit('ulid', 'ulid', 'mit', ['ulid']),
    credit('sentry', 'Sentry', 'mit', ['@sentry/', '@sentry-internal/', 'import-in-the-middle', 'require-in-the-middle']),
    credit('electron', 'Electron', 'mit', ['electron'], ['electron', 'chromium']),
    credit('node', 'Node.js', 'mit', []),
    { id: 'sqlite', name: 'SQLite', licence: 'public', url: 'https://sqlite.org/copyright.html', packages: [], bundled: [] },
];

export function creditFor(packageName: string): Credit | null {
    return (
        CREDITS.find((entry) =>
            entry.packages.some((name) => (name.endsWith('/') ? packageName.startsWith(name) : packageName === name)),
        ) ?? null
    );
}

export function packageOf(specifier: string): string | null {
    if (specifier.startsWith('.') || specifier.startsWith('/') || specifier.includes(':')) {
        return null;
    }
    const parts = specifier.split('/');
    return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? null);
}
