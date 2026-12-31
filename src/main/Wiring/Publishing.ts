import { ClipFolderScanner } from '../Publishing/Application/ClipFolderScanner';
import { ImportClipsHandler } from '../Publishing/Application/ImportClips/ImportClipsHandler';
import { MarkClipsUsedHandler } from '../Publishing/Application/MarkClipsUsed/MarkClipsUsedHandler';
import { PickClipHandler } from '../Publishing/Application/PickClip/PickClipHandler';
import { PreviewClipImportHandler } from '../Publishing/Application/PreviewClipImport/PreviewClipImportHandler';
import { SetPostClipsHandler } from '../Publishing/Application/SetPostClips/SetPostClipsHandler';
import { ShowFootageHandler } from '../Publishing/Application/ShowFootage/ShowFootageHandler';
import { ShowSeriesHandler } from '../Publishing/Application/ShowSeries/ShowSeriesHandler';
import { ShowSeriesEpisodesHandler } from '../Publishing/Application/ShowSeriesEpisodes/ShowSeriesEpisodesHandler';
import { CreateSeriesHandler } from '../Publishing/Application/CreateSeries/CreateSeriesHandler';
import { EditSeriesHandler } from '../Publishing/Application/EditSeries/EditSeriesHandler';
import { SetSeriesStateHandler } from '../Publishing/Application/SetSeriesState/SetSeriesStateHandler';
import { DeleteSeriesHandler } from '../Publishing/Application/DeleteSeries/DeleteSeriesHandler';
import { ChooseRhythmSeriesHandler } from '../Publishing/Application/ChooseRhythmSeries/ChooseRhythmSeriesHandler';
import { showSeriesChannel } from '../Publishing/Presentation/Ipc/ShowSeriesChannel';
import { showSeriesEpisodesChannel } from '../Publishing/Presentation/Ipc/ShowSeriesEpisodesChannel';
import { createSeriesChannel } from '../Publishing/Presentation/Ipc/CreateSeriesChannel';
import { editSeriesChannel } from '../Publishing/Presentation/Ipc/EditSeriesChannel';
import { setSeriesStateChannel } from '../Publishing/Presentation/Ipc/SetSeriesStateChannel';
import { deleteSeriesChannel } from '../Publishing/Presentation/Ipc/DeleteSeriesChannel';
import { chooseRhythmSeriesChannel } from '../Publishing/Presentation/Ipc/ChooseRhythmSeriesChannel';
import { TagClipsHandler } from '../Publishing/Application/TagClips/TagClipsHandler';
import { UndoClipImportHandler } from '../Publishing/Application/UndoClipImport/UndoClipImportHandler';
import { UnpickClipHandler } from '../Publishing/Application/UnpickClip/UnpickClipHandler';
import { CachedVideoHeaders } from '../Library/Application/CachedVideoHeaders';
import { NodeVideoHeaders } from '../Library/Infrastructure/Files/NodeVideoHeaders';
import { importClipsChannel } from '../Publishing/Presentation/Ipc/ImportClipsChannel';
import { markClipsUsedChannel } from '../Publishing/Presentation/Ipc/MarkClipsUsedChannel';
import { pickClipChannel } from '../Publishing/Presentation/Ipc/PickClipChannel';
import { previewClipImportChannel } from '../Publishing/Presentation/Ipc/PreviewClipImportChannel';
import { setPostClipsChannel } from '../Publishing/Presentation/Ipc/SetPostClipsChannel';
import { showFootageChannel } from '../Publishing/Presentation/Ipc/ShowFootageChannel';
import { tagClipsChannel } from '../Publishing/Presentation/Ipc/TagClipsChannel';
import { undoClipImportChannel } from '../Publishing/Presentation/Ipc/UndoClipImportChannel';
import { unpickClipChannel } from '../Publishing/Presentation/Ipc/UnpickClipChannel';
import { AddPostHandler } from '../Publishing/Application/AddPost/AddPostHandler';
import { DeletePostHandler } from '../Publishing/Application/DeletePost/DeletePostHandler';
import { EditPostHandler } from '../Publishing/Application/EditPost/EditPostHandler';
import { MovePostHandler } from '../Publishing/Application/MovePost/MovePostHandler';
import { SwapPostsHandler } from '../Publishing/Application/SwapPosts/SwapPostsHandler';
import { ReplacePostSeriesHandler } from '../Publishing/Application/ReplacePostSeries/ReplacePostSeriesHandler';
import { SeriesShifts } from '../Publishing/Application/SeriesShifts';
import { StepVideos } from '../Publishing/Application/StepVideos';
import { RestorePostDaysHandler } from '../Publishing/Application/RestorePostDays/RestorePostDaysHandler';
import { FillPlanHandler } from '../Publishing/Application/FillPlan/FillPlanHandler';
import { SetPostStatusHandler } from '../Publishing/Application/SetPostStatus/SetPostStatusHandler';
import { SetVideoProgressHandler } from '../Publishing/Application/SetVideoProgress/SetVideoProgressHandler';
import { MarkShootHandler } from '../Publishing/Application/MarkShoot/MarkShootHandler';
import { PreviewShootHandler } from '../Publishing/Application/PreviewShoot/PreviewShootHandler';
import { ShowPublishingHandler } from '../Publishing/Application/ShowPublishing/ShowPublishingHandler';
import { StartPromotionHandler } from '../Publishing/Application/StartPromotion/StartPromotionHandler';
import { StopPromotionHandler } from '../Publishing/Application/StopPromotion/StopPromotionHandler';
import { addPostChannel } from '../Publishing/Presentation/Ipc/AddPostChannel';
import { deletePostChannel } from '../Publishing/Presentation/Ipc/DeletePostChannel';
import { editPostChannel } from '../Publishing/Presentation/Ipc/EditPostChannel';
import { movePostChannel } from '../Publishing/Presentation/Ipc/MovePostChannel';
import { swapPostsChannel } from '../Publishing/Presentation/Ipc/SwapPostsChannel';
import { replacePostSeriesChannel } from '../Publishing/Presentation/Ipc/ReplacePostSeriesChannel';
import { restorePostDaysChannel } from '../Publishing/Presentation/Ipc/RestorePostDaysChannel';
import { setPostStatusChannel } from '../Publishing/Presentation/Ipc/SetPostStatusChannel';
import { setVideoProgressChannel } from '../Publishing/Presentation/Ipc/SetVideoProgressChannel';
import { markShootChannel } from '../Publishing/Presentation/Ipc/MarkShootChannel';
import { previewShootChannel } from '../Publishing/Presentation/Ipc/PreviewShootChannel';
import { showPublishingChannel } from '../Publishing/Presentation/Ipc/ShowPublishingChannel';
import { startPromotionChannel } from '../Publishing/Presentation/Ipc/StartPromotionChannel';
import { stopPromotionChannel } from '../Publishing/Presentation/Ipc/StopPromotionChannel';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import type { Adapters } from './Adapters';

export function publishingHandlers(shared: Adapters) {
    const {
        config,
        transaction,
        preferences,
        today,
        songs,
        releases,
        plans,
        links,
        posts,
        promotions,
        clips,
        shoots,
        seriesRepository,
        catalog,
        fileSystem,
        probe,
        reader,
        writer,
    } = shared;
    const showPublishing = new ShowPublishingHandler(catalog, today);
    const showSeries = new ShowSeriesHandler(catalog, today);
    const fillPlan = new FillPlanHandler(catalog, posts, transaction, today);
    const stepVideos = new StepVideos(releases, plans);
    const seriesShifts = new SeriesShifts(posts, fillPlan);
    const videoHeaders = new CachedVideoHeaders(new NodeVideoHeaders(), fileSystem);
    const clipScanner = new ClipFolderScanner(fileSystem);
    const showFootage = new ShowFootageHandler(catalog, reader, videoHeaders, today);
    return {
        showPublishing,
        startPromotion: new StartPromotionHandler(catalog, promotions, transaction, today, showPublishing),
        stopPromotion: new StopPromotionHandler(catalog, promotions, transaction, today, showPublishing),
        setPostStatus: new SetPostStatusHandler(catalog, posts, transaction, today, showPublishing),
        setVideoProgress: new SetVideoProgressHandler(catalog, posts, shoots, transaction, today, showPublishing),
        markShoot: new MarkShootHandler(catalog, posts, shoots, transaction, today, showPublishing),
        previewShoot: new PreviewShootHandler(catalog, today),
        editPost: new EditPostHandler(catalog, posts, shoots, transaction, today, showPublishing, stepVideos),
        movePost: new MovePostHandler(catalog, posts, seriesRepository, transaction, today, showPublishing, stepVideos, fillPlan),
        swapPosts: new SwapPostsHandler(catalog, posts, transaction, today, showPublishing, stepVideos, fillPlan),
        replacePostSeries: new ReplacePostSeriesHandler(catalog, posts, shoots, transaction, today, showPublishing),
        addPost: new AddPostHandler(
            songs,
            posts,
            transaction,
            today,
            showPublishing,
            catalog,
            clips,
            seriesRepository,
            stepVideos,
            fillPlan,
        ),
        deletePost: new DeletePostHandler(catalog, posts, transaction, today, showPublishing, clips, fillPlan),
        restorePostDays: new RestorePostDaysHandler(posts, seriesRepository, clips, stepVideos, transaction, today, showPublishing),
        fillPlan,
        showFootage,
        previewClipImport: new PreviewClipImportHandler(catalog, clipScanner, videoHeaders, preferences, config.home, today),
        importClips: new ImportClipsHandler(catalog, clipScanner, writer, clips, preferences, probe, transaction, today, shoots),
        undoClipImport: new UndoClipImportHandler(links, probe, transaction, shoots),
        tagClips: new TagClipsHandler(catalog, clips, transaction, today, showFootage),
        pickClip: new PickClipHandler(catalog, clips, posts, transaction, today, showFootage),
        unpickClip: new UnpickClipHandler(catalog, clips, transaction, today, showFootage),
        setPostClips: new SetPostClipsHandler(catalog, clips, posts, transaction, today, showFootage),
        markClipsUsed: new MarkClipsUsedHandler(catalog, clips, transaction, today, showFootage),
        showSeries,
        showSeriesEpisodes: new ShowSeriesEpisodesHandler(catalog, today),
        createSeries: new CreateSeriesHandler(seriesRepository, posts, transaction, today, showSeries),
        editSeries: new EditSeriesHandler(seriesRepository, posts, preferences, transaction, today, showSeries, seriesShifts),
        setSeriesState: new SetSeriesStateHandler(seriesRepository, preferences, transaction, today, showSeries, seriesShifts),
        deleteSeries: new DeleteSeriesHandler(seriesRepository, preferences, posts, transaction, showSeries, clips, shoots),
        chooseRhythmSeries: new ChooseRhythmSeriesHandler(seriesRepository, preferences, transaction, today, showSeries),
    };
}

export function publishingChannels(handlers: ReturnType<typeof publishingHandlers>): AnyChannel[] {
    return [
        showPublishingChannel(handlers.showPublishing),
        startPromotionChannel(handlers.startPromotion),
        stopPromotionChannel(handlers.stopPromotion),
        setPostStatusChannel(handlers.setPostStatus),
        setVideoProgressChannel(handlers.setVideoProgress),
        previewShootChannel(handlers.previewShoot),
        markShootChannel(handlers.markShoot),
        editPostChannel(handlers.editPost),
        movePostChannel(handlers.movePost),
        swapPostsChannel(handlers.swapPosts),
        replacePostSeriesChannel(handlers.replacePostSeries),
        addPostChannel(handlers.addPost),
        deletePostChannel(handlers.deletePost),
        restorePostDaysChannel(handlers.restorePostDays),
        showFootageChannel(handlers.showFootage),
        previewClipImportChannel(handlers.previewClipImport),
        importClipsChannel(handlers.importClips),
        undoClipImportChannel(handlers.undoClipImport),
        tagClipsChannel(handlers.tagClips),
        pickClipChannel(handlers.pickClip),
        unpickClipChannel(handlers.unpickClip),
        setPostClipsChannel(handlers.setPostClips),
        markClipsUsedChannel(handlers.markClipsUsed),
        showSeriesChannel(handlers.showSeries),
        showSeriesEpisodesChannel(handlers.showSeriesEpisodes),
        createSeriesChannel(handlers.createSeries),
        editSeriesChannel(handlers.editSeries),
        setSeriesStateChannel(handlers.setSeriesState),
        deleteSeriesChannel(handlers.deleteSeries),
        chooseRhythmSeriesChannel(handlers.chooseRhythmSeries),
    ];
}
