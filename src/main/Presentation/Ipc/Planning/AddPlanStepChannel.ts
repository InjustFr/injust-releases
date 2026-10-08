import * as v from 'valibot';
import type { StepTiming } from '../../../Application/Planning/AddPlanStep/AddPlanStep';
import type { AddPlanStepHandler } from '../../../Application/Planning/AddPlanStep/AddPlanStepHandler';
import { PLAN_PHASES } from '../../../Domain/Planning/PlanPhase';
import { STEP_NOTES_MAX, STEP_TITLE_MAX } from '../../../Domain/Planning/PlanStep';
import { idOf } from '../../../Domain/Shared/Id';
import { WORK_STATUSES, WorkStatus } from '../../../Domain/Shared/WorkStatus';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { choice, day, id, integer, object, text, title, ValidationKey } from '../Payload';

const timing = (offsetDays: number | null, deadline: string | null): StepTiming =>
    deadline === null ? { offsetDays: offsetDays ?? 0, deadline: null } : { offsetDays: null, deadline: DayParameter.of(deadline) };

export const addPlanStepChannel = (handler: AddPlanStepHandler): Channel<'add-plan-step'> =>
    defineChannel({
        name: 'add-plan-step',
        schema: v.pipe(
            object({
                releaseId: id(),
                title: title(STEP_TITLE_MAX),
                phase: choice(PLAN_PHASES),
                offsetDays: v.nullable(integer()),
                deadline: v.nullable(day()),
                pinnedOn: v.optional(v.nullable(day()), null),
                notes: v.optional(v.nullable(text(STEP_NOTES_MAX)), null),
                status: v.optional(choice(WORK_STATUSES), WorkStatus.Todo),
            }),
            v.forward(
                v.check((input) => (input.offsetDays === null) !== (input.deadline === null), ValidationKey.Required),
                ['deadline'],
            ),
        ),
        run: (input) =>
            handler.handle({
                releaseId: idOf(input.releaseId),
                title: input.title,
                phase: input.phase,
                when: timing(input.offsetDays, input.deadline),
                pinnedOn: input.pinnedOn === null ? null : DayParameter.of(input.pinnedOn),
                notes: input.notes,
                status: input.status,
            }),
    });
