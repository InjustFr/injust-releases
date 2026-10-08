import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DefaultStageTemplate } from '../../../src/main/Domain/Studio/DefaultStageTemplate';
import en from '../../../src/renderer/vue/i18n/en/stages.json';
import fr from '../../../src/renderer/vue/i18n/fr/stages.json';

interface StageRow {
    number: number;
    key: string;
    enTitle: string;
    frTitle: string;
    enHint: string;
    frHint: string;
}

const NO_BREAK_SPACE = /\u00a0/gu;

function stageRows(markdown: string): StageRow[] {
    return markdown
        .split('\n')
        .map((line) => /^\| (\d+) \| `([a-z_]+)` \| (.+?) \| (.+?) \| (.+?) \| (.+?) \|$/u.exec(line))
        .flatMap((match) =>
            match === null
                ? []
                : [
                      {
                          number: Number(match[1]),
                          key: match[2] ?? '',
                          enTitle: match[3] ?? '',
                          frTitle: match[4] ?? '',
                          enHint: match[5] ?? '',
                          frHint: match[6] ?? '',
                      },
                  ],
        );
}

const songsDoc = readFileSync(new URL('../../../docs/business/songs.md', import.meta.url), 'utf8');
const messages = { en: en as Record<string, { title: string; hint: string }>, fr: fr as Record<string, { title: string; hint: string }> };
const plain = (message: string | undefined): string => (message ?? '').replace(NO_BREAK_SPACE, ' ');

describe('templates documentation', () => {
    const rows = stageRows(songsDoc);

    it('lists the default stages in the order of the code', () => {
        expect(rows.map((row) => row.key)).toEqual(DefaultStageTemplate.keys());
        expect(rows.map((row) => row.number)).toEqual(DefaultStageTemplate.keys().map((_, index) => index + 1));
    });

    it('uses the translated stage titles and hints', () => {
        for (const row of rows) {
            expect(row.enTitle, row.key).toBe(messages.en[row.key]?.title);
            expect(row.enHint, row.key).toBe(messages.en[row.key]?.hint);
            expect(row.frTitle, row.key).toBe(plain(messages.fr[row.key]?.title));
            expect(row.frHint, row.key).toBe(plain(messages.fr[row.key]?.hint));
        }
    });

    it('translates exactly the template stages', () => {
        expect(Object.keys(messages.en)).toEqual(DefaultStageTemplate.keys());
        expect(Object.keys(messages.fr)).toEqual(DefaultStageTemplate.keys());
    });
});
