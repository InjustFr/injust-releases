import { createReadStream } from 'node:fs';
import { lstat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import type { MediaFile, MediaSource } from '../../Application/Library/MediaSource';

export class NodeMediaSource implements MediaSource {
    async describe(path: string): Promise<MediaFile | null> {
        let size: number;
        try {
            const facts = await lstat(path);
            if (!facts.isFile()) {
                return null;
            }
            size = facts.size;
        } catch {
            return null;
        }
        return {
            size,
            open: (start, end) => Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream<Uint8Array>,
        };
    }
}
