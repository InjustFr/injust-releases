import { SetSongCreditsHandler } from '../Studio/Application/SetSongCredits/SetSongCreditsHandler';
import { EditSongLyricsHandler } from '../Studio/Application/EditSongLyrics/EditSongLyricsHandler';
import { EditSongMetadataHandler } from '../Studio/Application/EditSongMetadata/EditSongMetadataHandler';
import { ChooseSongTakeHandler } from '../Studio/Application/ChooseSongTake/ChooseSongTakeHandler';
import { chooseSongTakeChannel } from '../Studio/Presentation/Ipc/ChooseSongTakeChannel';
import { ChooseSongClosenessHandler } from '../Studio/Application/ChooseSongCloseness/ChooseSongClosenessHandler';
import { chooseSongClosenessChannel } from '../Studio/Presentation/Ipc/ChooseSongClosenessChannel';
import { RecordSacemDeclarationHandler } from '../Studio/Application/RecordSacemDeclaration/RecordSacemDeclarationHandler';
import { setSongCreditsChannel } from '../Studio/Presentation/Ipc/SetSongCreditsChannel';
import { editSongLyricsChannel } from '../Studio/Presentation/Ipc/EditSongLyricsChannel';
import { editSongMetadataChannel } from '../Studio/Presentation/Ipc/EditSongMetadataChannel';
import { recordSacemDeclarationChannel } from '../Studio/Presentation/Ipc/RecordSacemDeclarationChannel';
import { AttachFileLinkHandler } from '../Studio/Application/AttachFileLink/AttachFileLinkHandler';
import { AddStageHandler } from '../Studio/Application/AddStage/AddStageHandler';
import { ChooseFinalMasterHandler } from '../Studio/Application/ChooseFinalMaster/ChooseFinalMasterHandler';
import { CompleteSongStagesHandler } from '../Studio/Application/CompleteSongStages/CompleteSongStagesHandler';
import { CreateSongHandler } from '../Studio/Application/CreateSong/CreateSongHandler';
import { DescribeStageHandler } from '../Studio/Application/DescribeStage/DescribeStageHandler';
import { EditSongHandler } from '../Studio/Application/EditSong/EditSongHandler';
import { RemoveStageHandler } from '../Studio/Application/RemoveStage/RemoveStageHandler';
import { RenameStageHandler } from '../Studio/Application/RenameStage/RenameStageHandler';
import { ReorderStagesHandler } from '../Studio/Application/ReorderStages/ReorderStagesHandler';
import { SetStageStatusHandler } from '../Studio/Application/SetStageStatus/SetStageStatusHandler';
import { UnshelveSongHandler } from '../Studio/Application/UnshelveSong/UnshelveSongHandler';
import { SqliteSongLinks } from '../Studio/Infrastructure/Persistence/Sqlite/SqliteSongLinks';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import { attachFileLinkChannel } from '../Studio/Presentation/Ipc/AttachFileLinkChannel';
import { addStageChannel } from '../Studio/Presentation/Ipc/AddStageChannel';
import { chooseFinalMasterChannel } from '../Studio/Presentation/Ipc/ChooseFinalMasterChannel';
import { completeSongStagesChannel } from '../Studio/Presentation/Ipc/CompleteSongStagesChannel';
import { createSongChannel } from '../Studio/Presentation/Ipc/CreateSongChannel';
import { describeStageChannel } from '../Studio/Presentation/Ipc/DescribeStageChannel';
import { editSongChannel } from '../Studio/Presentation/Ipc/EditSongChannel';
import { removeStageChannel } from '../Studio/Presentation/Ipc/RemoveStageChannel';
import { renameStageChannel } from '../Studio/Presentation/Ipc/RenameStageChannel';
import { reorderStagesChannel } from '../Studio/Presentation/Ipc/ReorderStagesChannel';
import { setStageStatusChannel } from '../Studio/Presentation/Ipc/SetStageStatusChannel';
import { unshelveSongChannel } from '../Studio/Presentation/Ipc/UnshelveSongChannel';
import type { Adapters } from './Adapters';
import type { overviewHandlers } from './Overview';

export function studioHandlers(shared: Adapters) {
    const { transaction, today, songs, linkPaths, links, roots, contributors, credits, presenter } = shared;
    const songLinks = new SqliteSongLinks(linkPaths);
    return {
        createSong: new CreateSongHandler(songs, transaction, today),
        editSong: new EditSongHandler(songs, transaction, today),
        unshelveSong: new UnshelveSongHandler(songs, transaction, today),
        setStageStatus: new SetStageStatusHandler(songs, transaction, today),
        addStage: new AddStageHandler(songs, transaction, today),
        renameStage: new RenameStageHandler(songs, transaction, today),
        describeStage: new DescribeStageHandler(songs, transaction, today),
        reorderStages: new ReorderStagesHandler(songs, transaction, today),
        removeStage: new RemoveStageHandler(songs, links, transaction, today),
        completeSongStages: new CompleteSongStagesHandler(songs, transaction, today),
        chooseFinalMaster: new ChooseFinalMasterHandler(songs, songLinks, transaction, today),
        attachFileLink: new AttachFileLinkHandler(links, songs, roots, transaction, presenter),
        editSongMetadata: new EditSongMetadataHandler(songs, credits, transaction, today),
        editSongLyrics: new EditSongLyricsHandler(songs, transaction, today),
        recordSacemDeclaration: new RecordSacemDeclarationHandler(songs, transaction, today),
        chooseSongTake: new ChooseSongTakeHandler(songs, transaction, today),
        chooseSongCloseness: new ChooseSongClosenessHandler(songs, transaction, today),
        setSongCredits: new SetSongCreditsHandler(songs, contributors, credits, transaction),
    };
}

export function studioChannels(
    handlers: ReturnType<typeof studioHandlers> & Pick<ReturnType<typeof overviewHandlers>, 'showSong'>,
): AnyChannel[] {
    return [
        createSongChannel(handlers.createSong),
        editSongChannel(handlers.editSong, handlers.showSong),
        unshelveSongChannel(handlers.unshelveSong, handlers.showSong),
        setStageStatusChannel(handlers.setStageStatus, handlers.showSong),
        addStageChannel(handlers.addStage, handlers.showSong),
        renameStageChannel(handlers.renameStage, handlers.showSong),
        describeStageChannel(handlers.describeStage, handlers.showSong),
        reorderStagesChannel(handlers.reorderStages, handlers.showSong),
        removeStageChannel(handlers.removeStage, handlers.showSong),
        completeSongStagesChannel(handlers.completeSongStages, handlers.showSong),
        chooseFinalMasterChannel(handlers.chooseFinalMaster, handlers.showSong),
        attachFileLinkChannel(handlers.attachFileLink),
        editSongMetadataChannel(handlers.editSongMetadata, handlers.showSong),
        editSongLyricsChannel(handlers.editSongLyrics, handlers.showSong),
        recordSacemDeclarationChannel(handlers.recordSacemDeclaration, handlers.showSong),
        chooseSongTakeChannel(handlers.chooseSongTake, handlers.showSong),
        chooseSongClosenessChannel(handlers.chooseSongCloseness, handlers.showSong),
        setSongCreditsChannel(handlers.setSongCredits, handlers.showSong),
    ];
}
