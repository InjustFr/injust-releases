import * as v from 'valibot';
import type { PreviewStatsImportHandler } from '../../Application/PreviewStatsImport/PreviewStatsImportHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { list, object, path, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';

export const STATS_PATHS_ACCEPTED = 200;

export const previewStatsImportChannel = (handler: PreviewStatsImportHandler): Channel<'preview-stats-import'> =>
    defineChannel({
        name: 'preview-stats-import',
        schema: object({ paths: v.pipe(list(path(), STATS_PATHS_ACCEPTED), v.minLength(1, ValidationKey.Required)) }),
        run: (input) => handler.handle({ paths: input.paths }),
    });
