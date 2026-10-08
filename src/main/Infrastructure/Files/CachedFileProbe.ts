import type { Clock } from '../../Application/Clock';
import type { FileProbe, ProbeFacts } from '../../Application/Library/FileProbe';
import type { FileSystem } from '../../Application/Library/FileSystem';
import { LibraryPath } from '../../Domain/Library/LibraryPath';
import type { Instant } from '../../Domain/Shared/Instant';

export const PROBE_TTL_MS = 30_000;

const MISSING: ProbeFacts = { exists: false, isDirectory: false, sizeBytes: null, modifiedAt: null };
const VAULT_MARKER = '.obsidian';

interface Cached<T> {
    readonly at: number;
    readonly value: Promise<T>;
}

export class CachedFileProbe implements FileProbe {
    private readonly factCache = new Map<string, Cached<ProbeFacts>>();
    private readonly vaultCache = new Map<string, Cached<boolean>>();

    constructor(
        private readonly fileSystem: FileSystem,
        private readonly clock: Clock,
        private readonly ttlMs: number = PROBE_TTL_MS,
    ) {}

    facts(path: string): Promise<ProbeFacts> {
        return this.cached(this.factCache, path, () => this.read(path));
    }

    async inVault(path: string): Promise<boolean> {
        let folder = LibraryPath.parent(path);
        while (!(await this.cached(this.vaultCache, folder, () => this.isVault(folder)))) {
            if (folder === '/') {
                return false;
            }
            folder = LibraryPath.parent(folder);
        }
        return true;
    }

    clear(): void {
        this.factCache.clear();
        this.vaultCache.clear();
    }

    private cached<T>(cache: Map<string, Cached<T>>, key: string, load: () => Promise<T>): Promise<T> {
        const now = this.clock.now().epochMs();
        const hit = cache.get(key);
        if (hit !== undefined && now - hit.at < this.ttlMs) {
            return hit.value;
        }
        const value = load();
        cache.set(key, { at: now, value });
        return value;
    }

    private async isVault(folder: string): Promise<boolean> {
        return (await this.fileSystem.stat(LibraryPath.join(folder, VAULT_MARKER)))?.isDirectory === true;
    }

    private async read(path: string): Promise<ProbeFacts> {
        const facts = await this.fileSystem.stat(path);
        if (facts === null) {
            return MISSING;
        }
        const modifiedAt =
            facts.isDirectory && LibraryPath.extension(path) === 'logicx'
                ? ((await this.projectDataTime(path)) ?? facts.modifiedAt)
                : facts.modifiedAt;
        return { exists: true, isDirectory: facts.isDirectory, sizeBytes: facts.sizeBytes, modifiedAt };
    }

    private async projectDataTime(packagePath: string): Promise<Instant | null> {
        const alternatives = LibraryPath.join(packagePath, 'Alternatives');
        const entries = (await this.fileSystem.list(alternatives)) ?? [];
        const times = await Promise.all(
            entries
                .filter((entry) => entry.isDirectory)
                .map(
                    async (entry) =>
                        (await this.fileSystem.stat(`${LibraryPath.join(alternatives, entry.name)}/ProjectData`))?.modifiedAt ?? null,
                ),
        );
        return times.reduce<Instant | null>(
            (newest, time) => (time !== null && (newest === null || newest.isBefore(time)) ? time : newest),
            null,
        );
    }
}
