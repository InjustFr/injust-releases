import type { SignInPlatform } from '../../../../contract/views';
import type { Logger } from '../../../Shared/Application/Logger';
import type { Today } from '../../../Shared/Application/Today';
import { newId } from '../../../Shared/Domain/Id';
import { SignInFailure } from '../../Domain/SignInFailure';
import { StatsConnection } from '../../Domain/StatsConnection';
import type { StatsConnectionRepository } from '../../Domain/StatsConnectionRepository';
import type { StatSource } from '../../Domain/StatSource';
import type { RefreshStatsHandler } from '../RefreshStats/RefreshStatsHandler';
import {
    SignInFailed,
    type Browser,
    type SignInClient,
    type SignInListener,
    type SignInListening,
    type SignInProvider,
    type SignInRequest,
} from '../SignIn';
import type { TokenVault, WorkQueue } from '../StatsPlatform';
import type { SignInStats } from './SignInStats';

export const SIGN_IN_WAIT_MS = 5 * 60_000;

export type SignInStatsHandlers = Readonly<Record<SignInPlatform, SignInStatsHandler>>;

const random = (): string => `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '');

export class SignInStatsHandler {
    private pending: AbortController | null = null;
    private lastFailure: SignInFailure | null = null;

    constructor(
        private readonly platform: StatSource,
        private readonly connections: StatsConnectionRepository,
        private readonly provider: SignInProvider,
        private readonly listener: SignInListener,
        private readonly browser: Browser,
        private readonly vault: TokenVault,
        private readonly queue: WorkQueue,
        private readonly today: Today,
        private readonly refresh: RefreshStatsHandler,
        private readonly logger: Logger,
        private readonly waitMs = SIGN_IN_WAIT_MS,
    ) {}

    waiting(): boolean {
        return this.pending !== null;
    }

    failure(): SignInFailure | null {
        return this.lastFailure;
    }

    async start(command: SignInStats): Promise<void> {
        const client = command.client ?? this.storedClient();
        if (this.pending !== null) {
            return;
        }
        if (client === null) {
            this.lastFailure = SignInFailure.Client;
            this.refresh.notify();
            return;
        }
        const abort = new AbortController();
        this.pending = abort;
        this.lastFailure = null;
        this.refresh.notify();
        const before = this.connections.find(this.platform)?.id();
        let listening: SignInListening | null = null;
        try {
            const state = random();
            listening = await this.listener.listen(state);
            const open = listening;
            abort.signal.addEventListener('abort', () => {
                open.close();
            });
            abort.signal.throwIfAborted();
            const request: SignInRequest = {
                client,
                redirectUri: open.redirectUri,
                state,
                verifier: random(),
                today: this.today.date().toString(),
            };
            try {
                await this.browser.open(this.provider.consentUrl(request));
            } catch {
                throw new SignInFailed(SignInFailure.Browser);
            }
            void this.finish(abort, open, request, before);
        } catch (error) {
            listening?.close();
            this.end(abort, error);
        }
    }

    cancel(): void {
        const pending = this.pending;
        this.pending = null;
        this.lastFailure = null;
        if (pending !== null) {
            pending.abort();
            this.refresh.notify();
        }
    }

    stop(): void {
        this.pending?.abort();
        this.pending = null;
    }

    private async finish(
        abort: AbortController,
        listening: SignInListening,
        request: SignInRequest,
        before: string | undefined,
    ): Promise<void> {
        let timer: NodeJS.Timeout | undefined;
        try {
            abort.signal.throwIfAborted();
            const answer = await Promise.race([
                listening.answer,
                new Promise<never>((_, reject) => {
                    abort.signal.addEventListener('abort', () => {
                        reject(new SignInFailed(SignInFailure.Unreachable));
                    });
                    timer = setTimeout(() => {
                        listening.close();
                        reject(new SignInFailed(SignInFailure.Timeout));
                    }, this.waitMs);
                    timer.unref();
                }),
            ]);
            clearTimeout(timer);
            if (answer === null) {
                throw new SignInFailed(SignInFailure.Refused);
            }
            const secret = await this.provider.complete(request, answer.code, abort.signal);
            const saved = await this.queue.enqueue(() => this.save(abort, secret, before));
            this.end(abort, null);
            if (saved) {
                this.refresh.cancel(this.platform);
                void this.refresh.handle(this.platform);
            }
        } catch (error) {
            clearTimeout(timer);
            listening.close();
            this.end(abort, error);
        }
    }

    private save(abort: AbortController, secret: string, before: string | undefined): boolean {
        const current = this.connections.find(this.platform);
        if (abort.signal.aborted || current?.id() !== before) {
            return false;
        }
        this.connections.save(
            StatsConnection.open(this.platform, newId<'StatsConnection'>(), this.vault.seal(secret), this.today.now(), current),
        );
        return true;
    }

    private end(abort: AbortController, error: unknown): void {
        if (this.pending !== abort) {
            return;
        }
        this.pending = null;
        if (error !== null) {
            if (!(error instanceof SignInFailed)) {
                this.logger.error('Stats sign-in failed', error);
            }
            this.lastFailure = error instanceof SignInFailed ? error.failure : SignInFailure.Unreachable;
        }
        this.refresh.notify();
    }

    private storedClient(): SignInClient | null {
        const sealed = this.connections.find(this.platform)?.toState().sealedToken;
        const secret = sealed === undefined ? null : this.vault.open(sealed);
        return secret === null ? null : this.provider.clientOf(secret);
    }
}
