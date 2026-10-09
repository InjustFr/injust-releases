import { readFileSync, statSync } from 'node:fs';
import type { PluginArchive } from '../../Application/Tasks/PluginArchive';

export const PLUGIN_ARCHIVE_FILE = 'injust-releases-sp.zip';
export const PLUGIN_ARCHIVE_MAX_BYTES = 10 * 1024 * 1024;

export class BundledPluginArchive implements PluginArchive {
    constructor(private readonly path: string) {}

    bytes(): Uint8Array | null {
        try {
            const stats = statSync(this.path);
            if (!stats.isFile() || stats.size > PLUGIN_ARCHIVE_MAX_BYTES) {
                return null;
            }
            return readFileSync(this.path);
        } catch {
            return null;
        }
    }
}
