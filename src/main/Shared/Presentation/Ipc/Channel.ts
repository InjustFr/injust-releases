import type { ChannelKind, ChannelName, ResponseOf } from '../../../../contract/channels';

export interface Channel<C extends ChannelName> {
    readonly name: C;
    readonly kind: ChannelKind;
    readonly notesChange: boolean;
    readonly fillsPlan: boolean;
    handle(payload: unknown): Promise<ResponseOf<C>>;
}

export type AnyChannel = { [C in ChannelName]: Channel<C> }[ChannelName];
