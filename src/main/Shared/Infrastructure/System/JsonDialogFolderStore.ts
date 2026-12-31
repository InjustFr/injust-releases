import { readFileSync, writeFileSync } from 'node:fs';
import type { DialogFolderStore } from '../../Application/DialogFolderStore';

export class JsonDialogFolderStore implements DialogFolderStore {
    constructor(private readonly path: string) {}

    load(): Record<string, string> {
        try {
            const parsed: unknown = JSON.parse(readFileSync(this.path, 'utf8'));
            if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
                return {};
            }
            return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
        } catch {
            return {};
        }
    }

    save(folders: Readonly<Record<string, string>>): void {
        try {
            writeFileSync(this.path, JSON.stringify(folders));
        } catch {
            return;
        }
    }
}
