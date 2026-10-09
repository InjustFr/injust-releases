import type { FileSystem } from '../../Application/Library/FileSystem';
import type { MediaHeaders } from '../../Application/Library/MediaHeaders';
import type { AudioHeader, ImageHeader } from '../../Domain/Library/MediaHeader';

export const MEDIA_HEADER_CACHE_SIZE = 500;

export class CachedMediaHeaders implements MediaHeaders {
    private readonly cache = new Map<string, Promise<ImageHeader | AudioHeader | null>>();

    constructor(
        private readonly inner: MediaHeaders,
        private readonly fileSystem: FileSystem,
        private readonly capacity: number = MEDIA_HEADER_CACHE_SIZE,
    ) {}

    async image(path: string): Promise<ImageHeader | null> {
        return (await this.cached('image', path, (real) => this.inner.image(real))) as ImageHeader | null;
    }

    async audio(path: string): Promise<AudioHeader | null> {
        return (await this.cached('audio', path, (real) => this.inner.audio(real))) as AudioHeader | null;
    }

    size(): number {
        return this.cache.size;
    }

    private async cached(
        kind: string,
        path: string,
        load: (real: string) => Promise<ImageHeader | AudioHeader | null>,
    ): Promise<ImageHeader | AudioHeader | null> {
        const real = await this.fileSystem.canonical(path);
        const facts = real === null ? null : await this.fileSystem.stat(real);
        if (real === null || facts === null || facts.isDirectory) {
            return null;
        }
        const key = `${kind}\u0000${real}\u0000${String(facts.sizeBytes)}\u0000${String(facts.modifiedAt.epochMs())}`;
        const hit = this.cache.get(key);
        if (hit !== undefined) {
            this.cache.delete(key);
            this.cache.set(key, hit);
            return hit;
        }
        const value = load(real);
        this.cache.set(key, value);
        while (this.cache.size > this.capacity) {
            const oldest = this.cache.keys().next().value;
            if (oldest === undefined) {
                break;
            }
            this.cache.delete(oldest);
        }
        return value;
    }
}
