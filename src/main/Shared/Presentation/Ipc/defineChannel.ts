import * as v from 'valibot';
import { CHANNELS, type ChannelName, type ResponseOf } from '../../../../contract/channels';
import type { Channel } from './Channel';

export interface ChannelDefinition<C extends ChannelName, S extends v.GenericSchema> {
    name: C;
    schema: S;
    run: (input: v.InferOutput<S>) => ResponseOf<C> | Promise<ResponseOf<C>>;
    notesChange?: boolean;
    fillsPlan?: boolean;
}

export function defineChannel<C extends ChannelName, S extends v.GenericSchema>(definition: ChannelDefinition<C, S>): Channel<C> {
    const kind = CHANNELS[definition.name];
    return {
        name: definition.name,
        kind,
        notesChange: kind === 'command' && (definition.notesChange ?? true),
        fillsPlan: kind === 'command' && (definition.fillsPlan ?? true),
        handle: async (payload: unknown) => definition.run(v.parse(definition.schema, payload)),
    };
}
