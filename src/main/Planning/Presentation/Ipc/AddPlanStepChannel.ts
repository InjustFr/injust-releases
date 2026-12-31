import * as v from 'valibot';
import type { StepTiming } from '../../Application/AddPlanStep/AddPlanStep';
import type { AddPlanStepHandler } from '../../Application/AddPlanStep/AddPlanStepHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { PLAN_PHASES } from '../../Domain/PlanPhase';
import { STEP_NOTES_MAX, STEP_TITLE_MAX } from '../../Domain/PlanStep';
import { idOf } from '../../../Shared/Domain/Id';
import { WORK_STATUSES, WorkStatus } from '../../../Shared/Domain/WorkStatus';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, day, id, integer, object, text, title, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';

const timing = (offsetDays: number | null, deadline: string | null): StepTiming =>
    deadline === null ? { offsetDays: offsetDays ?? 0, deadline: null } : { offsetDays: null, deadline: DayParameter.of(deadline) };

export const addPlanStepChannel = (handler: AddPlanStepHandler, show: ShowReleaseHandler): Channel<'add-plan-step'> =>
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
        run: (input) => {
            handler.handle({
                releaseId: idOf(input.releaseId),
                title: input.title,
                phase: input.phase,
                when: timing(input.offsetDays, input.deadline),
                pinnedOn: input.pinnedOn === null ? null : DayParameter.of(input.pinnedOn),
                notes: input.notes,
                status: input.status,
            });
            return show.handle(idOf(input.releaseId));
        },
    });
