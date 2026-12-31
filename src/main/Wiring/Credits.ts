import { CreateContributorHandler } from '../Credits/Application/CreateContributor/CreateContributorHandler';
import { DeleteContributorHandler } from '../Credits/Application/DeleteContributor/DeleteContributorHandler';
import { EditContributorHandler } from '../Credits/Application/EditContributor/EditContributorHandler';
import { ListContributorsHandler } from '../Credits/Application/ListContributors/ListContributorsHandler';
import { createContributorChannel } from '../Credits/Presentation/Ipc/CreateContributorChannel';
import { deleteContributorChannel } from '../Credits/Presentation/Ipc/DeleteContributorChannel';
import { editContributorChannel } from '../Credits/Presentation/Ipc/EditContributorChannel';
import { listContributorsChannel } from '../Credits/Presentation/Ipc/ListContributorsChannel';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import type { Adapters } from './Adapters';

export function creditsHandlers(shared: Adapters) {
    const { transaction, today, contributors, credits } = shared;
    const listContributors = new ListContributorsHandler(contributors, credits);
    return {
        listContributors,
        createContributor: new CreateContributorHandler(contributors, transaction, today, listContributors),
        editContributor: new EditContributorHandler(contributors, transaction, today, listContributors),
        deleteContributor: new DeleteContributorHandler(contributors, transaction, listContributors),
    };
}

export function creditsChannels(handlers: ReturnType<typeof creditsHandlers>): AnyChannel[] {
    return [
        listContributorsChannel(handlers.listContributors),
        createContributorChannel(handlers.createContributor),
        editContributorChannel(handlers.editContributor),
        deleteContributorChannel(handlers.deleteContributor),
    ];
}
