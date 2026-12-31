import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { PostRepository } from '../../../Publishing/Domain/PostRepository';
import type { Clock } from '../../../Shared/Application/Clock';
import type { Logger } from '../../../Shared/Application/Logger';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { Day } from '../../../Shared/Domain/Day';
import { newId } from '../../../Shared/Domain/Id';
import type { Instant } from '../../../Shared/Domain/Instant';
import { StatsPlatformFailed } from '../../Domain/Exception/StatsPlatformFailed';
import { Metrics } from '../../Domain/Metrics';
import { StatFormat, StatFormats } from '../../Domain/StatFormat';
import { StatGrain } from '../../Domain/StatGrain';
import { STAT_KEY_MAX, STAT_LABEL_MAX } from '../../Domain/StatLimits';
import type { StatRecord } from '../../Domain/StatRecord';
import type { StatsConnection } from '../../Domain/StatsConnection';
import type { StatsConnectionRepository } from '../../Domain/StatsConnectionRepository';
import { StatsFailure } from '../../Domain/StatsFailure';
import { ImportOverlay, StatsImportPlanner } from '../../Domain/StatsImportPlanner';
import type { StatsRepository } from '../../Domain/StatsRepository';
import { StatSource } from '../../Domain/StatSource';
import { keepMatchedPosts } from '../KeepMatchedPosts';
import { StatMatching } from '../StatMatching';
import type { FetchedPost, StatsPlatform, TokenVault, WorkQueue } from '../StatsPlatform';
import { StatRematch } from '../StatRematch';

const RETRY_AFTER_MS = 3_600_000;

const FETCHED_AS: Readonly<Record<Exclude<StatSource, typeof StatSource.Spotify>, { format: StatFormat; fileName: string }>> = {
    [StatSource.Instagram]: { format: StatFormat.InstagramFetched, fileName: 'Instagram' },
    [StatSource.TikTok]: { format: StatFormat.TiktokFetched, fileName: 'TikTok' },
    [StatSource.YoutubeShorts]: { format: StatFormat.YoutubeFetched, fileName: 'YouTube' },
};

const clip = (text: string, max: number): string => Array.from(text).slice(0, max).join('');

const digestOf = (id: string): string =>
    Array.from(id, (char) => char.charCodeAt(0).toString(16))
        .join('')
        .padEnd(64, '0');

const localStamp = (instant: Instant, zone: string): string =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).format(instant.epochMs());

export class RefreshStatsHandler {
    private readonly running = new Map<StatSource, string>();
    private readonly failedAt = new Map<string, Instant>();
    private readonly aborts = new Map<AbortController, StatSource>();
    private changed: () => void = () => undefined;
    private stopped = false;

    constructor(
        private readonly connections: StatsConnectionRepository,
        private readonly platforms: ReadonlyMap<StatSource, StatsPlatform>,
        private readonly vault: TokenVault,
        private readonly queue: WorkQueue,
        private readonly transaction: Transaction,
        private readonly catalog: CatalogReader,
        private readonly stats: StatsRepository,
        private readonly posts: PostRepository,
        private readonly today: Today,
        private readonly clock: Clock,
        private readonly noteChange: (now: Instant) => void,
        private readonly logger: Logger,
    ) {}

    listen(changed: () => void): void {
        this.changed = changed;
    }

    notify(): void {
        this.changed();
    }

    stop(): void {
        this.stopped = true;
        this.cancel();
    }

    cancel(platform?: StatSource): void {
        for (const [abort, source] of this.aborts) {
            if (platform === undefined || platform === source) {
                abort.abort();
            }
        }
    }

    isRunning(platform: StatSource): boolean {
        const id = this.running.get(platform);
        return id !== undefined && this.connections.find(platform)?.id() === id;
    }

    async refreshDue(): Promise<void> {
        await Promise.all(
            [...this.platforms.keys()].map(async (platform) => {
                const connection = this.stopped ? null : this.connections.find(platform);
                if (connection?.dueOn(this.today.date(), this.clock.zone()) !== true) {
                    return;
                }
                const failed = this.failedAt.get(connection.id());
                if (failed === undefined || !this.clock.now().isBefore(failed.plusMs(RETRY_AFTER_MS))) {
                    await this.handle(platform);
                }
            }),
        );
    }

    async updateAll(): Promise<void> {
        await Promise.all(
            [...this.platforms.keys()]
                .filter((platform) => this.connections.find(platform)?.toState().refused === false)
                .map((platform) => this.handle(platform)),
        );
    }

    async handle(platform: StatSource): Promise<void> {
        const client = this.platforms.get(platform);
        const connection = this.stopped ? null : this.connections.find(platform);
        if (client === undefined || connection === null || this.running.get(platform) === connection.id()) {
            return;
        }
        const id = connection.id();
        this.running.set(platform, id);
        this.changed();
        const abort = new AbortController();
        this.aborts.set(abort, platform);
        try {
            const secret = await this.secret(client, connection, abort.signal);
            const posts = await client.posts(secret, {
                signal: abort.signal,
                now: this.clock.now(),
                today: this.today.date(),
                keep: (renewed) =>
                    this.whileCurrent(connection, (current) => {
                        current.kept(this.vault.seal(renewed));
                        this.connections.save(current);
                    }),
            });
            await this.whileCurrent(connection, (current) => {
                this.replace(platform, posts);
                current.succeeded(this.clock.now(), posts.filter((post) => post.isVideo).length);
                this.connections.save(current);
                this.failedAt.delete(id);
                this.noteChange(this.clock.now());
            });
        } catch (error) {
            await this.fail(connection, error);
        } finally {
            this.aborts.delete(abort);
            if (this.running.get(platform) === id) {
                this.running.delete(platform);
            }
            if (!this.stopped) {
                this.changed();
            }
        }
    }

    private async fail(connection: StatsConnection, error: unknown): Promise<void> {
        const failure = error instanceof StatsPlatformFailed ? error.failure : StatsFailure.Incomplete;
        if (!(error instanceof StatsPlatformFailed) && !this.stopped) {
            this.logger.error('Stats refresh failed', error);
        }
        this.failedAt.set(connection.id(), this.clock.now());
        await this.whileCurrent(connection, (current) => {
            current.failed(failure);
            this.connections.save(current);
        });
    }

    private async whileCurrent(connection: StatsConnection, work: (current: StatsConnection) => void): Promise<void> {
        const { platform } = connection.toState();
        await this.queue.enqueue(() => {
            if (this.stopped) {
                return;
            }
            this.transaction.run(() => {
                const current = this.connections.find(platform);
                if (current?.id() === connection.id()) {
                    work(current);
                }
            });
        });
    }

    private async secret(client: StatsPlatform, connection: StatsConnection, signal: AbortSignal): Promise<string> {
        const token = this.vault.open(connection.toState().sealedToken);
        if (token === null) {
            throw new StatsPlatformFailed(StatsFailure.Refused);
        }
        if (client.renew === undefined || !connection.renewalDue(this.clock.now())) {
            return token;
        }
        try {
            const renewed = await client.renew(token, signal);
            await this.whileCurrent(connection, (current) => {
                current.renewed(this.vault.seal(renewed.token), this.clock.now().plusMs(renewed.lastsMs));
                this.connections.save(current);
            });
            return renewed.token;
        } catch (error) {
            if (error instanceof StatsPlatformFailed && error.failure === StatsFailure.Refused) {
                throw error;
            }
            return token;
        }
    }

    private record(source: StatSource, post: FetchedPost): StatRecord {
        const zone = this.clock.zone();
        const caption = clip(post.caption?.trim() ?? '', STAT_LABEL_MAX);
        return {
            source,
            grain: StatGrain.Post,
            externalKey: clip(post.id, STAT_KEY_MAX),
            day: Day.at(post.publishedAt, zone),
            publishedAt: localStamp(post.publishedAt, zone),
            label: caption === '' ? null : caption,
            isVideo: post.isVideo,
            songHint: null,
            metrics: Metrics.of(post.metrics),
        };
    }

    private replace(source: StatSource, fetched: readonly FetchedPost[]): void {
        const { format, fileName } = FETCHED_AS[source as keyof typeof FETCHED_AS];
        const today = this.today.date();
        const now = this.today.now();
        const index = new CatalogIndex(this.catalog.snapshot());
        const snapshots = this.stats.snapshots();
        const importId = newId<'StatImport'>();
        const [planned] = StatsImportPlanner.plan(
            [
                {
                    file: { format, records: fetched.map((post) => this.record(source, post)), needsSong: () => false },
                    fileName,
                    entryName: null,
                    sha256: digestOf(importId),
                    asOf: today,
                    period: null,
                    songId: null,
                },
            ],
            {
                imported: new Map(),
                snapshots: snapshots.filter(
                    (entry) => entry.source !== source || entry.grain !== StatGrain.Post || StatFormats.isFetched(entry.format),
                ),
                hints: new ImportOverlay(snapshots).previous(),
                aliases: this.stats.aliases(),
            },
            StatMatching.context(index, today),
            now,
            { importId: () => importId, rowId: () => newId<'StatRow'>() },
        );
        this.stats.removeImports(
            this.stats
                .imports()
                .filter((summary) => summary.format === format)
                .map((summary) => summary.id),
        );
        const added = planned?.statImport ?? null;
        if (added === null) {
            return;
        }
        this.stats.add(added);
        keepMatchedPosts(added.rows(), this.posts, now);
        StatRematch.unmatched(source, index, today, this.stats, this.posts, now);
    }
}
