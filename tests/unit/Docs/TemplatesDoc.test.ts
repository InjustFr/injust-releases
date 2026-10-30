import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RELEASE_TYPES } from '../../../src/main/Domain/Catalog/ReleaseType';
import type { Gate } from '../../../src/main/Domain/Planning/Gate';
import { PLAN_PHASES } from '../../../src/main/Domain/Planning/PlanPhase';
import { PlanTemplates } from '../../../src/main/Domain/Planning/Template/PlanTemplates';
import { StepCatalogue } from '../../../src/main/Domain/Planning/Template/StepCatalogue';
import { STEP_KEYS } from '../../../src/main/Domain/Planning/Template/StepKey';
import { DefaultStageTemplate } from '../../../src/main/Domain/Studio/DefaultStageTemplate';
import enPlan from '../../../src/renderer/vue/i18n/en/plan.json';
import en from '../../../src/contract/catalogues/en/stages.json';
import enSteps from '../../../src/contract/catalogues/en/steps.json';
import frPlan from '../../../src/renderer/vue/i18n/fr/plan.json';
import fr from '../../../src/contract/catalogues/fr/stages.json';
import frSteps from '../../../src/contract/catalogues/fr/steps.json';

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

interface StepRow {
    number: number;
    key: string;
    phase: string;
    gate: string;
    enTitle: string;
    frTitle: string;
    enHint: string;
    frHint: string;
}

const planDoc = readFileSync(new URL('../../../docs/business/plan.md', import.meta.url), 'utf8');
const stepMessages = {
    en: enSteps as Record<string, { title: string; hint: string }>,
    fr: frSteps as Record<string, { title: string; hint: string }>,
};

function stepRows(markdown: string): StepRow[] {
    return markdown.split('\n').flatMap((line) => {
        const match = /^\| (\d+) \| `([a-z0-9_]+)` \| ([a-z]+) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \|$/u.exec(line);
        return match === null
            ? []
            : [
                  {
                      number: Number(match[1]),
                      key: match[2] ?? '',
                      phase: match[3] ?? '',
                      gate: match[4] ?? '',
                      enTitle: match[5] ?? '',
                      frTitle: match[6] ?? '',
                      enHint: match[7] ?? '',
                      frHint: match[8] ?? '',
                  },
              ];
    });
}

function offsetRows(markdown: string): Map<string, (number | null)[]> {
    const offset = (cell: string): number | null => (cell === '—' ? null : Number(cell.replace('−', '-')));
    return new Map(
        markdown.split('\n').flatMap((line) => {
            const match = /^\| `([a-z0-9_]+)` \| (\S+) \| (\S+) \| (\S+) \|$/u.exec(line);
            return match === null
                ? []
                : [[match[1] ?? '', [offset(match[2] ?? ''), offset(match[3] ?? ''), offset(match[4] ?? '')]] as const];
        }),
    );
}

function phaseRows(markdown: string): [string, string, string][] {
    return markdown.split('\n').flatMap((line) => {
        const match = /^\| `([a-z]+)` \| ([^|]+?) \| ([^|]+?) \|$/u.exec(line);
        return match === null ? [] : [[match[1] ?? '', match[2] ?? '', match[3] ?? ''] as [string, string, string]];
    });
}

const gateCell = (gate: Gate | null): string =>
    gate === null ? '—' : gate.kind === 'stage' ? `stage \`${gate.stage}\`` : `single rank ${String(gate.rank)}`;

describe('plan templates documentation', () => {
    const rows = stepRows(planDoc);

    it('lists the step catalogue in the order of the code, with its phases and gates', () => {
        expect(rows.map((row) => row.key)).toEqual([...STEP_KEYS]);
        expect(rows.map((row) => row.number)).toEqual(STEP_KEYS.map((_, index) => index + 1));
        for (const row of rows) {
            const entry = StepCatalogue.entries()[row.number - 1];
            expect([row.phase, row.gate], row.key).toEqual([entry?.phase, gateCell(entry?.gate ?? null)]);
        }
    });

    it('uses the translated step titles and hints', () => {
        for (const row of rows) {
            expect(row.enTitle, row.key).toBe(stepMessages.en[row.key]?.title);
            expect(row.enHint, row.key).toBe(stepMessages.en[row.key]?.hint);
            expect(row.frTitle, row.key).toBe(plain(stepMessages.fr[row.key]?.title));
            expect(row.frHint, row.key).toBe(plain(stepMessages.fr[row.key]?.hint));
        }
        expect(Object.keys(stepMessages.en)).toEqual([...STEP_KEYS]);
        expect(Object.keys(stepMessages.fr)).toEqual([...STEP_KEYS]);
    });

    it('gives each template the documented offsets', () => {
        const offsets = offsetRows(planDoc);
        expect([...offsets.keys()]).toEqual([...STEP_KEYS]);
        RELEASE_TYPES.forEach((type, column) => {
            const template = PlanTemplates.for(type);
            for (const key of STEP_KEYS) {
                expect(template.step(key)?.offsetDays ?? null, `${type} ${key}`).toBe(offsets.get(key)?.[column]);
            }
        });
        expect(planDoc).toContain('| **Steps** | **29** | **31** | **32** |');
    });

    it('translates the phases in the documented order', () => {
        const phases = phaseRows(planDoc);
        expect(phases.map(([key]) => key)).toEqual([...PLAN_PHASES]);
        for (const [key, english, french] of phases) {
            expect((enPlan as { phases: Record<string, string> }).phases[key]).toBe(english);
            expect(plain((frPlan as { phases: Record<string, string> }).phases[key])).toBe(french);
        }
    });
});
