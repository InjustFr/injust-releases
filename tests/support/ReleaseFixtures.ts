import { Release } from '../../src/main/Domain/Catalog/Release';
import { ReleaseTone } from '../../src/main/Domain/Catalog/ReleaseTone';
import type { ReleaseType } from '../../src/main/Domain/Catalog/ReleaseType';
import { Plan } from '../../src/main/Domain/Planning/Plan';
import type { PlanTemplate, TemplateStep } from '../../src/main/Domain/Planning/Template/PlanTemplate';
import { PlanTemplates } from '../../src/main/Domain/Planning/Template/PlanTemplates';
import { StepCatalogue } from '../../src/main/Domain/Planning/Template/StepCatalogue';
import type { StepKey } from '../../src/main/Domain/Planning/Template/StepKey';
import type { PlanStep, PlanStepData } from '../../src/main/Domain/Planning/PlanStep';
import { Day } from '../../src/main/Domain/Shared/Day';
import { newId } from '../../src/main/Domain/Shared/Id';
import type { Instant } from '../../src/main/Domain/Shared/Instant';
import { LEGACY_VIDEO_STEPS } from './LegacyVideoSteps';
import { NOW } from './SongFixtures';

export const TODAY = Day.of('2026-10-08');

export const day = (iso: string): Day => Day.of(iso);

export function newRelease(title: string, type: ReleaseType, releaseOn: string | null = null, now: Instant = NOW): Release {
    return Release.create(newId<'Release'>(), title, type, releaseOn === null ? null : Day.of(releaseOn), ReleaseTone.Berry, now);
}

export function singleOf(parent: Release, title: string, releaseOn: string | null): Release {
    const single = newRelease(title, 'single', releaseOn);
    single.attachTo(parent, NOW);
    return single;
}

export function planOf(release: Release): Plan {
    return Plan.generate(release.id(), PlanTemplates.for(release.type()), NOW);
}

export function legacyTemplate(type: ReleaseType): PlanTemplate {
    const current = PlanTemplates.for(type);
    const steps = StepCatalogue.entries().flatMap((entry): TemplateStep[] => {
        const legacy = LEGACY_VIDEO_STEPS.find((candidate) => candidate.key === entry.key)?.offsets[type];
        const step = current.step(entry.key);
        if (step !== null) {
            return [step];
        }
        return legacy === undefined
            ? []
            : [{ key: entry.key, phase: entry.phase, offsetDays: legacy, position: entry.position, gate: entry.gate }];
    });
    return { type, steps: () => [...steps], step: (key) => steps.find((step) => step.key === key) ?? null };
}

export function legacyPlanOf(release: Release): Plan {
    return Plan.generate(release.id(), legacyTemplate(release.type()), NOW);
}

export function stepOf(plan: Plan, key: StepKey): PlanStep {
    const step = plan.step(key);
    if (step === null) {
        throw new Error(`No ${key} step`);
    }
    return step;
}

export function withStep(plan: Plan, key: StepKey, change: Partial<PlanStepData>): Plan {
    const data = plan.toState();
    return Plan.restore({ ...data, steps: data.steps.map((step) => (step.key === key ? { ...step, ...change } : step)) });
}
