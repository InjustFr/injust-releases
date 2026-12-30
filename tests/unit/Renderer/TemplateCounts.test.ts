import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RELEASE_TYPES } from '../../../src/main/Domain/Catalog/ReleaseType';
import { PlanTemplates } from '../../../src/main/Domain/Planning/Template/PlanTemplates';

const source = readFileSync(new URL('../../../src/renderer/vue/domain/plan/templates.ts', import.meta.url), 'utf8');

describe('renderer template counts', () => {
    it('match the plan templates, so the dialogs announce the right number of steps', () => {
        for (const type of RELEASE_TYPES) {
            const count = new RegExp(`\\b${type}: (\\d+)`, 'u').exec(source)?.[1];
            expect(Number(count), type).toBe(PlanTemplates.for(type).steps().length);
        }
    });
});
