import * as v from 'valibot';
import type { PreviewStatsImportHandler } from '../../../Application/Stats/PreviewStatsImport/PreviewStatsImportHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { list, object, path, ValidationKey } from '../Payload';

export const STATS_PATHS_ACCEPTED = 200;

export const previewStatsImportChannel = (handler: PreviewStatsImportHandler): Channel<'preview-stats-import'> =>
    defineChannel({
        name: 'preview-stats-import',
        schema: object({ paths: v.pipe(list(path(), STATS_PATHS_ACCEPTED), v.minLength(1, ValidationKey.Required)) }),
        run: (input) => handler.handle({ paths: input.paths }),
    });
