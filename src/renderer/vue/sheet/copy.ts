export interface ClipboardWriter {
    writeText(text: string): Promise<void>;
}

export const COPIED_FOR_MS = 1500;

export async function copyText(clipboard: ClipboardWriter | undefined, text: string): Promise<boolean> {
    if (clipboard === undefined) {
        return false;
    }
    try {
        await clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}
