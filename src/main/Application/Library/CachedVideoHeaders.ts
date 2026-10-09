import type { FileSystem } from './FileSystem';
import { UNREADABLE_VIDEO, type VideoHeader, type VideoHeaders } from './VideoHeaders';

export const VIDEO_HEADER_CACHE_SIZE = 500;

export class CachedVideoHeaders implements VideoHeaders {
    private readonly cache = new Map<string, Promise<VideoHeader>>();

    constructor(
        private readonly headers: VideoHeaders,
        private readonly fileSystem: FileSystem,
        private readonly capacity: number = VIDEO_HEADER_CACHE_SIZE,
    ) {}

    async video(path: string): Promise<VideoHeader> {
        const real = await this.fileSystem.canonical(path);
        const facts = real === null ? null : await this.fileSystem.stat(real);
        if (real === null || facts === null || facts.isDirectory) {
            return UNREADABLE_VIDEO;
        }
        const key = `${real}\u0000${String(facts.sizeBytes)}\u0000${String(facts.modifiedAt.epochMs())}`;
        const hit = this.cache.get(key);
        if (hit !== undefined) {
            this.cache.delete(key);
            this.cache.set(key, hit);
            return hit;
        }
        const value = this.headers.video(real);
        this.cache.set(key, value);
        while (this.cache.size > this.capacity) {
            const oldest = this.cache.keys().next();
            if (oldest.done === true) {
                break;
            }
            this.cache.delete(oldest.value);
        }
        return value;
    }
}
