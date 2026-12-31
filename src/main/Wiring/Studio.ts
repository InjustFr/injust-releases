import { SetSongCreditsHandler } from '../Studio/Application/SetSongCredits/SetSongCreditsHandler';
import { EditSongLyricsHandler } from '../Studio/Application/EditSongLyrics/EditSongLyricsHandler';
import { EditSongMetadataHandler } from '../Studio/Application/EditSongMetadata/EditSongMetadataHandler';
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
import type { ShowSongHandler } from '../Overview/Application/ShowSong/ShowSongHandler';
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

export function studioHandlers(shared: Adapters, showSong: ShowSongHandler) {
    const { transaction, today, songs, linkPaths, links, roots, contributors, credits, presenter } = shared;
    const songLinks = new SqliteSongLinks(linkPaths);
    return {
        createSong: new CreateSongHandler(songs, transaction, today),
        editSong: new EditSongHandler(songs, transaction, today, showSong),
        unshelveSong: new UnshelveSongHandler(songs, transaction, today, showSong),
        setStageStatus: new SetStageStatusHandler(songs, transaction, today, showSong),
        addStage: new AddStageHandler(songs, transaction, today, showSong),
        renameStage: new RenameStageHandler(songs, transaction, today, showSong),
        describeStage: new DescribeStageHandler(songs, transaction, today, showSong),
        reorderStages: new ReorderStagesHandler(songs, transaction, today, showSong),
        removeStage: new RemoveStageHandler(songs, links, transaction, today, showSong),
        completeSongStages: new CompleteSongStagesHandler(songs, transaction, today, showSong),
        chooseFinalMaster: new ChooseFinalMasterHandler(songs, songLinks, transaction, today, showSong),
        attachFileLink: new AttachFileLinkHandler(links, songs, roots, transaction, presenter),
        editSongMetadata: new EditSongMetadataHandler(songs, credits, transaction, today, showSong),
        editSongLyrics: new EditSongLyricsHandler(songs, transaction, today, showSong),
        recordSacemDeclaration: new RecordSacemDeclarationHandler(songs, transaction, today, showSong),
        setSongCredits: new SetSongCreditsHandler(songs, contributors, credits, transaction, showSong),
    };
}

export function studioChannels(handlers: ReturnType<typeof studioHandlers>): AnyChannel[] {
    return [
        createSongChannel(handlers.createSong),
        editSongChannel(handlers.editSong),
        unshelveSongChannel(handlers.unshelveSong),
        setStageStatusChannel(handlers.setStageStatus),
        addStageChannel(handlers.addStage),
        renameStageChannel(handlers.renameStage),
        describeStageChannel(handlers.describeStage),
        reorderStagesChannel(handlers.reorderStages),
        removeStageChannel(handlers.removeStage),
        completeSongStagesChannel(handlers.completeSongStages),
        chooseFinalMasterChannel(handlers.chooseFinalMaster),
        attachFileLinkChannel(handlers.attachFileLink),
        editSongMetadataChannel(handlers.editSongMetadata),
        editSongLyricsChannel(handlers.editSongLyrics),
        recordSacemDeclarationChannel(handlers.recordSacemDeclaration),
        setSongCreditsChannel(handlers.setSongCredits),
    ];
}
