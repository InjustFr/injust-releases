import { Kernel, type KernelConfig } from '../../src/main/Kernel';
import type { ChannelName, ResponseOf } from '../../src/contract/channels';
import type { Envelope } from '../../src/contract/envelope';
import type { Dispatcher } from '../../src/main/Shared/Presentation/Ipc/Dispatcher';
import type { GuardedEvent } from '../../src/main/Shared/Presentation/Ipc/SenderGuard';
import { Instant } from '../../src/main/Shared/Domain/Instant';
import { FakeNative } from './FakeNative';
import { FrozenClock } from './FrozenClock';
import { RecordingLogger } from './RecordingLogger';
import { createTempDir, type TempDir } from './TempDir';

export interface TestKernelOptions {
    now?: string;
    zone?: string;
    systemLanguages?: readonly string[];
    userDataDir?: string;
    schemes?: readonly string[];
    pluginArchive?: string;
    spBridgeDir?: string;
    instagramUrl?: string;
    googleUrl?: string;
    tiktokUrl?: string;
}

const googleAt = (url: string): KernelConfig['google'] => ({
    consent: 'https://google.invalid/auth',
    token: `${url}/token`,
    data: `${url}/youtube/v3`,
    analytics: `${url}/v2/reports`,
});

export const TRUSTED_EVENT: GuardedEvent = { sender: { mainFrame: null }, senderFrame: null };

export class TestKernel {
    private constructor(
        readonly kernel: Kernel,
        readonly native: FakeNative,
        readonly clock: FrozenClock,
        readonly logger: RecordingLogger,
        readonly dir: TempDir,
        readonly dispatcher: Dispatcher,
        readonly systemLanguages: string[],
        readonly schemes: Set<string>,
    ) {}

    static boot(options: TestKernelOptions = {}): TestKernel {
        const dir = createTempDir();
        const clock = new FrozenClock(options.now, options.zone);
        const logger = new RecordingLogger();
        const native = new FakeNative();
        const systemLanguages = [...(options.systemLanguages ?? ['en-GB'])];
        const schemes = new Set<string>(options.schemes ?? []);
        const config: KernelConfig = {
            userDataDir: options.userDataDir ?? dir.join('userData'),
            home: dir.join('home'),
            clock,
            appVersion: '0.1.0',
            versions: { app: '0.1.0', electron: '44.7.0', chrome: '152.0.7977.130', node: '24.21.0', sqlite: '3.53.4' },
            systemLanguages: () => systemLanguages,
            urlSchemes: { canOpen: (scheme) => schemes.has(scheme) },
            logger,
            licences: { electron: dir.join('licenses', 'LICENSE'), chromium: dir.join('licenses', 'LICENSES.chromium.html') },
            spBridgeDir: options.spBridgeDir ?? dir.join('sp-bridge'),
            instagramUrl: options.instagramUrl ?? 'http://127.0.0.1:9',
            tiktok: { consent: 'https://tiktok.invalid/auth', api: `${options.tiktokUrl ?? 'http://127.0.0.1:9'}/v2` },
            google: googleAt(options.googleUrl ?? 'http://127.0.0.1:9'),
            pluginArchive: options.pluginArchive ?? dir.join('sp-plugin', 'injust-releases-sp.zip'),
        };
        const kernel = Kernel.boot(config, native);
        const dispatcher = kernel.dispatcher({ trusted: () => true });
        return new TestKernel(kernel, native, clock, logger, dir, dispatcher, systemLanguages, schemes);
    }

    async invoke<C extends ChannelName>(name: C, payload: unknown): Promise<Envelope<ResponseOf<C>>> {
        const channel = this.kernel.channels.find((candidate) => candidate.name === name);
        if (channel === undefined) {
            throw new Error(`No channel ${name}`);
        }
        return (await this.dispatcher.dispatch(channel, TRUSTED_EVENT, payload)) as Envelope<ResponseOf<C>>;
    }

    async data<C extends ChannelName>(name: C, payload: unknown): Promise<ResponseOf<C>> {
        const envelope = await this.invoke(name, payload);
        if (!envelope.ok) {
            throw new Error(`${name} failed: ${JSON.stringify(envelope.error)}`);
        }
        return envelope.data;
    }

    walkTo(iso: string): void {
        const target = Instant.of(iso);
        const step = 28 * 24 * 3_600_000;
        while (target.epochMs() - this.clock.now().epochMs() > step) {
            this.clock.advance(step);
            this.kernel.fillPlan();
        }
        this.clock.set(iso);
        this.kernel.fillPlan();
    }

    close(): void {
        this.kernel.close();
        this.dir.dispose();
    }
}
