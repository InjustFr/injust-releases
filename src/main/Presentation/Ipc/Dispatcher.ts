import type { Envelope } from '../../../contract/envelope';
import type { Clock } from '../../Application/Clock';
import type { Instant } from '../../Domain/Shared/Instant';
import type { AnyChannel } from './Channel';
import type { CommandQueue } from './CommandQueue';
import { forbidden, type ErrorMapper } from './ErrorMapper';
import type { GuardedEvent, TrustPolicy } from './SenderGuard';

export interface IpcRegistrar<E extends GuardedEvent> {
    handle(channel: string, listener: (event: E, payload: unknown) => Promise<Envelope<unknown>>): void;
}

export interface ChangeListener {
    noteChange(now: Instant): void;
}

export class Dispatcher {
    constructor(
        private readonly guard: TrustPolicy,
        private readonly queue: CommandQueue,
        private readonly errors: ErrorMapper,
        private readonly changes: ChangeListener,
        private readonly clock: Clock,
        private readonly fill: () => void,
    ) {}

    registerAll<E extends GuardedEvent>(registrar: IpcRegistrar<E>, channels: readonly AnyChannel[]): void {
        for (const channel of channels) {
            registrar.handle(channel.name, (event, payload) => this.dispatch(channel, event, payload));
        }
    }

    async dispatch(channel: AnyChannel, event: GuardedEvent, payload: unknown): Promise<Envelope<unknown>> {
        if (!this.guard.trusted(event)) {
            return { ok: false, error: forbidden() };
        }
        const run = async (): Promise<unknown> => {
            const answer = await channel.handle(payload);
            if (channel.fillsPlan) {
                this.fill();
            }
            return answer;
        };
        let data: unknown;
        try {
            data = channel.kind === 'command' ? await this.queue.enqueue(run) : await run();
        } catch (error) {
            return { ok: false, error: this.errors.of(error, channel.name) };
        }
        if (channel.kind === 'command' && channel.notesChange) {
            this.changes.noteChange(this.clock.now());
        }
        return { ok: true, data };
    }
}
