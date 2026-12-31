import * as v from 'valibot';
import type { AcceptLinkSuggestionsHandler } from '../../Application/AcceptLinkSuggestions/AcceptLinkSuggestionsHandler';
import { FILE_KINDS } from '../../Domain/FileKind';
import { LinkTargetType } from '../../Domain/LinkTarget';
import { MASTER_VERSION_MAX, MASTER_VERSION_MIN } from '../../Domain/MasterVersion';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, int, list, object, path } from '../../../Shared/Presentation/Ipc/Payload';

export const SUGGESTIONS_MAX = 500;

const SUGGESTION_TARGETS = [LinkTargetType.Song, LinkTargetType.Release] as const;

export const acceptLinkSuggestionsChannel = (handler: AcceptLinkSuggestionsHandler): Channel<'accept-link-suggestions'> =>
    defineChannel({
        name: 'accept-link-suggestions',
        schema: object({
            items: list(
                object({
                    path: path(),
                    kind: choice(FILE_KINDS),
                    version: v.nullable(int(MASTER_VERSION_MIN, MASTER_VERSION_MAX)),
                    target: object({ type: choice(SUGGESTION_TARGETS), id: id() }),
                }),
                SUGGESTIONS_MAX,
            ),
        }),
        run: (input) =>
            handler.handle({
                items: input.items.map((item) => ({ path: item.path, kind: item.kind, version: item.version, target: { ...item.target } })),
            }),
    });
