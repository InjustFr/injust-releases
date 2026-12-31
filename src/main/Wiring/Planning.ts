import { ChangeReleaseTypeHandler } from '../Planning/Application/ChangeReleaseType/ChangeReleaseTypeHandler';
import { CreateReleaseHandler } from '../Planning/Application/CreateRelease/CreateReleaseHandler';
import { PromoteTrackToSingleHandler } from '../Planning/Application/PromoteTrackToSingle/PromoteTrackToSingleHandler';
import type { ShowReleaseHandler } from '../Overview/Application/ShowRelease/ShowReleaseHandler';
import { AddPlanStepHandler } from '../Planning/Application/AddPlanStep/AddPlanStepHandler';
import { CatchUpPlanHandler } from '../Planning/Application/CatchUpPlan/CatchUpPlanHandler';
import { DeletePlanStepHandler } from '../Planning/Application/DeletePlanStep/DeletePlanStepHandler';
import { EditPlanStepHandler } from '../Planning/Application/EditPlanStep/EditPlanStepHandler';
import { MovePlanStepHandler } from '../Planning/Application/MovePlanStep/MovePlanStepHandler';
import { PinPlanStepHandler } from '../Planning/Application/PinPlanStep/PinPlanStepHandler';
import { RestoreTemplateStepsHandler } from '../Planning/Application/RestoreTemplateSteps/RestoreTemplateStepsHandler';
import { SetStepStatusHandler } from '../Planning/Application/SetStepStatus/SetStepStatusHandler';
import { changeReleaseTypeChannel } from '../Planning/Presentation/Ipc/ChangeReleaseTypeChannel';
import { createReleaseChannel } from '../Planning/Presentation/Ipc/CreateReleaseChannel';
import { promoteTrackToSingleChannel } from '../Planning/Presentation/Ipc/PromoteTrackToSingleChannel';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import { addPlanStepChannel } from '../Planning/Presentation/Ipc/AddPlanStepChannel';
import { catchUpPlanChannel } from '../Planning/Presentation/Ipc/CatchUpPlanChannel';
import { deletePlanStepChannel } from '../Planning/Presentation/Ipc/DeletePlanStepChannel';
import { editPlanStepChannel } from '../Planning/Presentation/Ipc/EditPlanStepChannel';
import { movePlanStepChannel } from '../Planning/Presentation/Ipc/MovePlanStepChannel';
import { pinPlanStepChannel } from '../Planning/Presentation/Ipc/PinPlanStepChannel';
import { restoreTemplateStepsChannel } from '../Planning/Presentation/Ipc/RestoreTemplateStepsChannel';
import { setStepStatusChannel } from '../Planning/Presentation/Ipc/SetStepStatusChannel';
import type { Adapters } from './Adapters';

export function planningHandlers(shared: Adapters, showRelease: ShowReleaseHandler) {
    const { transaction, today, songs, releases, plans, links, families } = shared;
    return {
        createRelease: new CreateReleaseHandler(releases, plans, transaction, today),
        changeReleaseType: new ChangeReleaseTypeHandler(releases, plans, links, transaction, today, showRelease),
        promoteTrackToSingle: new PromoteTrackToSingleHandler(releases, songs, plans, families, transaction, today),
        setStepStatus: new SetStepStatusHandler(plans, transaction, today, showRelease),
        addPlanStep: new AddPlanStepHandler(releases, plans, transaction, today, showRelease),
        editPlanStep: new EditPlanStepHandler(plans, transaction, showRelease),
        movePlanStep: new MovePlanStepHandler(releases, plans, transaction, showRelease),
        pinPlanStep: new PinPlanStepHandler(releases, plans, transaction, showRelease),
        deletePlanStep: new DeletePlanStepHandler(plans, transaction, showRelease),
        restoreTemplateSteps: new RestoreTemplateStepsHandler(releases, plans, transaction, today, showRelease),
        catchUpPlan: new CatchUpPlanHandler(releases, plans, transaction, today, showRelease),
    };
}

export function planningChannels(handlers: ReturnType<typeof planningHandlers>): AnyChannel[] {
    return [
        createReleaseChannel(handlers.createRelease),
        changeReleaseTypeChannel(handlers.changeReleaseType),
        promoteTrackToSingleChannel(handlers.promoteTrackToSingle),
        setStepStatusChannel(handlers.setStepStatus),
        addPlanStepChannel(handlers.addPlanStep),
        editPlanStepChannel(handlers.editPlanStep),
        movePlanStepChannel(handlers.movePlanStep),
        pinPlanStepChannel(handlers.pinPlanStep),
        deletePlanStepChannel(handlers.deletePlanStep),
        restoreTemplateStepsChannel(handlers.restoreTemplateSteps),
        catchUpPlanChannel(handlers.catchUpPlan),
    ];
}
