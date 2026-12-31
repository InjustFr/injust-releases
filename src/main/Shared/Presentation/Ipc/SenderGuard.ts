export interface GuardedFrame {
    readonly url: string;
}

export interface GuardedEvent {
    readonly sender: { readonly mainFrame: unknown };
    readonly senderFrame: GuardedFrame | null;
}

export interface TrustPolicy {
    trusted(event: GuardedEvent): boolean;
}

export class SenderGuard implements TrustPolicy {
    constructor(
        private readonly window: () => unknown,
        private readonly origins: readonly string[],
    ) {}

    trusted(event: GuardedEvent): boolean {
        const frame = event.senderFrame;
        if (frame === null || frame !== event.sender.mainFrame) {
            return false;
        }
        if (!this.origins.some((origin) => frame.url.startsWith(origin))) {
            return false;
        }
        const contents = this.window();
        return contents !== null && contents === event.sender;
    }
}
