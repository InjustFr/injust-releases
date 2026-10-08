import * as v from 'valibot';
import type { AcceptLinkSuggestionsHandler } from '../../../Application/Library/AcceptLinkSuggestions/AcceptLinkSuggestionsHandler';
import { FILE_KINDS } from '../../../Domain/Library/FileKind';
import { LinkTargetType } from '../../../Domain/Library/LinkTarget';
import { MASTER_VERSION_MAX, MASTER_VERSION_MIN } from '../../../Domain/Library/MasterVersion';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, int, list, object, path } from '../Payload';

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
