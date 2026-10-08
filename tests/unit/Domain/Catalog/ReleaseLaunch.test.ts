import { describe, expect, it } from 'vitest';
import { ReleaseLaunch } from '../../../../src/main/Domain/Catalog/ReleaseLaunch';
import { PlanTemplates } from '../../../../src/main/Domain/Planning/Template/PlanTemplates';
import { NOW } from '../../../support/SongFixtures';
import { TODAY, newRelease } from '../../../support/ReleaseFixtures';

describe('ReleaseLaunch (R8, P1)', () => {
    it('celebrates a release dated before today and gives it an empty plan', () => {
        const release = newRelease('Sick Of Me', 'single', '2026-10-07');
        const plan = ReleaseLaunch.start(release, PlanTemplates.for('single'), TODAY, NOW);
        expect(plan.isEmpty()).toBe(true);
        expect(plan.releaseId()).toBe(release.id());
        expect(release.celebratedAt()).toEqual(NOW);
    });

    it.each([
        ['today', '2026-10-08'],
        ['tomorrow', '2026-10-09'],
        ['no date', null],
    ])('generates the plan of the type without celebrating for %s', (_, releaseOn) => {
        const release = newRelease('Untitled EP', 'ep', releaseOn);
        const plan = ReleaseLaunch.start(release, PlanTemplates.for('ep'), TODAY, NOW);
        expect(plan.steps()).toHaveLength(28);
        expect(release.celebratedAt()).toBeNull();
    });
});
