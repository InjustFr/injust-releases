import * as v from 'valibot';
import type { DeleteStatImportHandler } from '../../../Application/Stats/DeleteStatImport/DeleteStatImportHandler';
import type { Id } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, list, object, ValidationKey } from '../Payload';

const IMPORTS_MAX = 40;

export const deleteStatImportChannel = (handler: DeleteStatImportHandler): Channel<'delete-stat-import'> =>
    defineChannel({
        name: 'delete-stat-import',
        schema: object({ importIds: v.pipe(list(id(), IMPORTS_MAX), v.minLength(1, ValidationKey.Required)) }),
        run: (input) => handler.handle({ importIds: input.importIds as Id<'StatImport'>[] }),
    });
