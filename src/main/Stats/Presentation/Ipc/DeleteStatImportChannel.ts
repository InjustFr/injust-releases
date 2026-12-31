import * as v from 'valibot';
import type { DeleteStatImportHandler } from '../../Application/DeleteStatImport/DeleteStatImportHandler';
import type { Id } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, list, object, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';

const IMPORTS_MAX = 40;

export const deleteStatImportChannel = (handler: DeleteStatImportHandler): Channel<'delete-stat-import'> =>
    defineChannel({
        name: 'delete-stat-import',
        schema: object({ importIds: v.pipe(list(id(), IMPORTS_MAX), v.minLength(1, ValidationKey.Required)) }),
        run: (input) => handler.handle({ importIds: input.importIds as Id<'StatImport'>[] }),
    });
