import * as v from 'valibot';
import type { EditPlanStepHandler } from '../../../Application/Planning/EditPlanStep/EditPlanStepHandler';
import { STEP_NOTES_MAX, STEP_TITLE_MAX } from '../../../Domain/Planning/PlanStep';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object, text } from '../Payload';

export const editPlanStepChannel = (handler: EditPlanStepHandler): Channel<'edit-plan-step'> =>
    defineChannel({
        name: 'edit-plan-step',
        schema: object({ stepId: id(), title: v.nullable(text(STEP_TITLE_MAX)), notes: v.nullable(text(STEP_NOTES_MAX)) }),
        run: (input) => handler.handle({ stepId: idOf(input.stepId), title: input.title, notes: input.notes }),
    });
