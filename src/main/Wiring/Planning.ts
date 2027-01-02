import { ChangeReleaseTypeHandler } from '../Planning/Application/ChangeReleaseType/ChangeReleaseTypeHandler';
import { CreateReleaseHandler } from '../Planning/Application/CreateRelease/CreateReleaseHandler';
import { PromoteTrackToSingleHandler } from '../Planning/Application/PromoteTrackToSingle/PromoteTrackToSingleHandler';
import { MakeSingleFromSongHandler } from '../Planning/Application/MakeSingleFromSong/MakeSingleFromSongHandler';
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
import { makeSingleFromSongChannel } from '../Planning/Presentation/Ipc/MakeSingleFromSongChannel';
import { addPlanStepChannel } from '../Planning/Presentation/Ipc/AddPlanStepChannel';
import { catchUpPlanChannel } from '../Planning/Presentation/Ipc/CatchUpPlanChannel';
import { deletePlanStepChannel } from '../Planning/Presentation/Ipc/DeletePlanStepChannel';
import { editPlanStepChannel } from '../Planning/Presentation/Ipc/EditPlanStepChannel';
import { movePlanStepChannel } from '../Planning/Presentation/Ipc/MovePlanStepChannel';
import { pinPlanStepChannel } from '../Planning/Presentation/Ipc/PinPlanStepChannel';
import { restoreTemplateStepsChannel } from '../Planning/Presentation/Ipc/RestoreTemplateStepsChannel';
import { setStepStatusChannel } from '../Planning/Presentation/Ipc/SetStepStatusChannel';
import type { Adapters } from './Adapters';
import type { overviewHandlers } from './Overview';

export function planningHandlers(shared: Adapters) {
    const { transaction, today, songs, releases, plans, links, families } = shared;
    return {
        createRelease: new CreateReleaseHandler(releases, plans, transaction, today),
        changeReleaseType: new ChangeReleaseTypeHandler(releases, plans, links, transaction, today),
        promoteTrackToSingle: new PromoteTrackToSingleHandler(releases, songs, plans, families, transaction, today),
        makeSingleFromSong: new MakeSingleFromSongHandler(releases, songs, plans, transaction, today),
        setStepStatus: new SetStepStatusHandler(plans, transaction, today),
        addPlanStep: new AddPlanStepHandler(releases, plans, transaction, today),
        editPlanStep: new EditPlanStepHandler(plans, transaction),
        movePlanStep: new MovePlanStepHandler(releases, plans, transaction),
        pinPlanStep: new PinPlanStepHandler(releases, plans, transaction),
        deletePlanStep: new DeletePlanStepHandler(plans, transaction),
        restoreTemplateSteps: new RestoreTemplateStepsHandler(releases, plans, transaction, today),
        catchUpPlan: new CatchUpPlanHandler(releases, plans, transaction, today),
    };
}

export function planningChannels(
    handlers: ReturnType<typeof planningHandlers> & Pick<ReturnType<typeof overviewHandlers>, 'showRelease'>,
): AnyChannel[] {
    return [
        createReleaseChannel(handlers.createRelease),
        changeReleaseTypeChannel(handlers.changeReleaseType, handlers.showRelease),
        promoteTrackToSingleChannel(handlers.promoteTrackToSingle),
        makeSingleFromSongChannel(handlers.makeSingleFromSong),
        setStepStatusChannel(handlers.setStepStatus, handlers.showRelease),
        addPlanStepChannel(handlers.addPlanStep, handlers.showRelease),
        editPlanStepChannel(handlers.editPlanStep, handlers.showRelease),
        movePlanStepChannel(handlers.movePlanStep, handlers.showRelease),
        pinPlanStepChannel(handlers.pinPlanStep, handlers.showRelease),
        deletePlanStepChannel(handlers.deletePlanStep, handlers.showRelease),
        restoreTemplateStepsChannel(handlers.restoreTemplateSteps, handlers.showRelease),
        catchUpPlanChannel(handlers.catchUpPlan, handlers.showRelease),
    ];
}
