import { readFileSync, writeFileSync } from 'node:fs';
import type { WindowBoundsState, WindowStateStore } from '../../Application/WindowStateStore';

const isBounds = (value: unknown): value is WindowBoundsState =>
    typeof value === 'object' &&
    value !== null &&
    ['x', 'y', 'width', 'height'].every((key) => Number.isFinite((value as Record<string, unknown>)[key]));

export class JsonWindowStateStore implements WindowStateStore {
    constructor(private readonly path: string) {}

    load(): WindowBoundsState | null {
        try {
            const parsed: unknown = JSON.parse(readFileSync(this.path, 'utf8'));
            return isBounds(parsed) ? { x: parsed.x, y: parsed.y, width: parsed.width, height: parsed.height } : null;
        } catch {
            return null;
        }
    }

    save(bounds: WindowBoundsState): void {
        try {
            writeFileSync(this.path, JSON.stringify(bounds));
        } catch {
            return;
        }
    }
}
