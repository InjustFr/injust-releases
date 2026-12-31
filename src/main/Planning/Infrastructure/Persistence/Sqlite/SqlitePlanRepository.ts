import { Plan } from '../../../Domain/Plan';
import { PLAN_PHASES } from '../../../Domain/PlanPhase';
import type { PlanRepository } from '../../../Domain/PlanRepository';
import type { PlanStepData } from '../../../Domain/PlanStep';
import { STEP_KEYS } from '../../../Domain/Template/StepKey';
import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import type { PlanStepRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const STEP_SELECT = `SELECT id, release_id, template_key, title, notes, phase, offset_days, pinned_on, moved, status, position, completed_at, created_at
    FROM plan_steps`;

const stepData = (row: PlanStepRow): PlanStepData => ({
    id: row.id as Id<'PlanStep'>,
    key: row.template_key === null ? null : RowValues.oneOf(row.template_key, STEP_KEYS, 'step key'),
    title: row.title,
    notes: row.notes,
    phase: RowValues.oneOf(row.phase, PLAN_PHASES, 'plan phase'),
    offsetDays: row.offset_days,
    pinnedOn: RowValues.dayOrNull(row.pinned_on),
    moved: row.moved === 1,
    status: RowValues.workStatus(row.status),
    position: row.position,
    completedAt: RowValues.instantOrNull(row.completed_at),
    createdAt: Instant.of(row.created_at),
});

export class SqlitePlanRepository implements PlanRepository {
    constructor(private readonly database: SqliteDatabase) {}

    save(plan: Plan): void {
        const data = plan.toState();
        this.database.run('DELETE FROM plan_steps WHERE release_id = :release AND id NOT IN (SELECT value FROM json_each(:ids))', {
            release: data.releaseId,
            ids: JSON.stringify(data.steps.map((step) => step.id)),
        });
        for (const step of data.steps) {
            this.database.run(
                `INSERT INTO plan_steps (id, release_id, template_key, title, notes, phase, offset_days, pinned_on, moved, status, position, completed_at, created_at)
                    VALUES (:id, :release, :key, :title, :notes, :phase, :offsetDays, :pinnedOn, :moved, :status, :position, :completedAt, :createdAt)
                    ON CONFLICT (id) DO UPDATE SET template_key = excluded.template_key, title = excluded.title, notes = excluded.notes,
                        phase = excluded.phase, offset_days = excluded.offset_days, pinned_on = excluded.pinned_on, moved = excluded.moved,
                        status = excluded.status, position = excluded.position, completed_at = excluded.completed_at`,
                {
                    id: step.id,
                    release: data.releaseId,
                    key: step.key,
                    title: step.title,
                    notes: step.notes,
                    phase: step.phase,
                    offsetDays: step.offsetDays,
                    pinnedOn: step.pinnedOn?.toString() ?? null,
                    moved: step.moved ? 1 : 0,
                    status: step.status,
                    position: step.position,
                    completedAt: step.completedAt?.toString() ?? null,
                    createdAt: step.createdAt.toString(),
                },
            );
        }
    }

    of(releaseId: Id<'Release'>): Plan {
        const rows = this.database.all<PlanStepRow>(`${STEP_SELECT} WHERE release_id = :release ORDER BY position, id`, {
            release: releaseId,
        });
        return Plan.restore({ releaseId, steps: rows.map(stepData) });
    }

    getByStep(stepId: Id<'PlanStep'>): Plan {
        const row = this.database.get<{ release_id: string }>('SELECT release_id FROM plan_steps WHERE id = :id', { id: stepId });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.Step, stepId);
        }
        return this.of(row.release_id as Id<'Release'>);
    }

    all(): Plan[] {
        const steps = new Map<string, PlanStepData[]>();
        for (const row of this.database.all<PlanStepRow>(`${STEP_SELECT} ORDER BY release_id, position, id`)) {
            steps.set(row.release_id, [...(steps.get(row.release_id) ?? []), stepData(row)]);
        }
        return [...steps].map(([releaseId, list]) => Plan.restore({ releaseId: releaseId as Id<'Release'>, steps: list }));
    }
}
