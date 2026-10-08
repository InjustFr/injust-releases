import type { ChannelName, RequestOf, ResponseOf } from './channels';
import type { Envelope } from './envelope';
import type { AppEvent } from './events';

export interface InjustBridge {
    invoke<C extends ChannelName>(channel: C, request: RequestOf<C>): Promise<Envelope<ResponseOf<C>>>;
    on(listener: (event: AppEvent) => void): () => void;
    pathForFile(file: File): string;
}
