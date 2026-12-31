import * as v from 'valibot';
import type { EditPlanStepHandler } from '../../Application/EditPlanStep/EditPlanStepHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { STEP_NOTES_MAX, STEP_TITLE_MAX } from '../../Domain/PlanStep';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object, text } from '../../../Shared/Presentation/Ipc/Payload';

export const editPlanStepChannel = (handler: EditPlanStepHandler, show: ShowReleaseHandler): Channel<'edit-plan-step'> =>
    defineChannel({
        name: 'edit-plan-step',
        schema: object({ stepId: id(), title: v.nullable(text(STEP_TITLE_MAX)), notes: v.nullable(text(STEP_NOTES_MAX)) }),
        run: (input) => show.handle(handler.handle({ stepId: idOf(input.stepId), title: input.title, notes: input.notes })),
    });
