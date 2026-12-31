import * as v from 'valibot';
import type { ImportStatsHandler } from '../../Application/ImportStats/ImportStatsHandler';
import type { Id } from '../../../Shared/Domain/Id';
import { STAT_PERIODS } from '../../Domain/StatPeriod';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, day, id, list, object, path, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';

export const IMPORT_FILES_MAX = 200;
const ENTRY_MAX = 255;

export const importStatsChannel = (handler: ImportStatsHandler): Channel<'import-stats'> =>
    defineChannel({
        name: 'import-stats',
        schema: object({
            files: v.pipe(
                list(
                    object({
                        path: path(),
                        entry: v.nullable(v.pipe(v.string(ValidationKey.InvalidPath), v.maxLength(ENTRY_MAX, ValidationKey.TooLong))),
                        asOf: day(),
                        period: v.nullable(choice(STAT_PERIODS)),
                        songId: v.nullable(id()),
                    }),
                    IMPORT_FILES_MAX,
                ),
                v.minLength(1, ValidationKey.Required),
            ),
        }),
        run: (input) =>
            handler.handle({
                files: input.files.map((file) => ({
                    path: file.path,
                    entry: file.entry,
                    asOf: DayParameter.of(file.asOf),
                    period: file.period,
                    songId: file.songId as Id<'Song'> | null,
                })),
            }),
    });
