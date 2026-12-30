import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WARNING_CODES } from '../../../src/main/Planning/Domain/Check/ReleaseWarning';
import en from '../../../src/renderer/vue/i18n/en/warnings.json';
import fr from '../../../src/renderer/vue/i18n/fr/warnings.json';

interface WarningRow {
    code: string;
    rule: string;
    severity: string;
    params: string[];
}

const releasesDoc = readFileSync(new URL('../../../docs/business/releases.md', import.meta.url), 'utf8');
const sentences = (tree: object): Record<string, string> =>
    Object.fromEntries(Object.entries(tree).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
const messages = { en: sentences(en), fr: sentences(fr) };
const placeholders = (message: string): string[] =>
    [...new Set([...message.matchAll(/\{(\w+)\}/gu)].map((match) => match[1] ?? ''))].sort();

function warningRows(markdown: string): WarningRow[] {
    return markdown.split('\n').flatMap((line) => {
        const match = /^\| `([a-z_]+)` \| (W\d+) \| (warning|info) \| (.+?) \|$/u.exec(line);
        if (match === null) {
            return [];
        }
        const params = match[4] === '—' ? [] : [...(match[4] ?? '').matchAll(/`([a-zA-Z]+)`/gu)].map((param) => param[1] ?? '');
        return [{ code: match[1] ?? '', rule: match[2] ?? '', severity: match[3] ?? '', params }];
    });
}

describe('warnings documentation', () => {
    const rows = warningRows(releasesDoc);

    it('documents every warning code of the code, in order', () => {
        expect(rows.map((row) => row.code)).toEqual([...WARNING_CODES]);
        expect(releasesDoc).toContain('**W12**');
    });

    it('translates every warning in English and French, with documented placeholders only', () => {
        expect(Object.keys(messages.en)).toEqual([...WARNING_CODES]);
        expect(Object.keys(messages.fr)).toEqual([...WARNING_CODES]);
        for (const row of rows) {
            for (const message of [messages.en[row.code] ?? '', messages.fr[row.code] ?? '']) {
                for (const placeholder of placeholders(message)) {
                    expect(row.params, `${row.code} {${placeholder}}`).toContain(placeholder);
                }
            }
        }
    });
});
