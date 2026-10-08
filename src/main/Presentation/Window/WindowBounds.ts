import type { WindowBoundsState } from '../../Application/WindowStateStore';

export interface WorkArea {
    x: number;
    y: number;
    width: number;
    height: number;
}

export const WINDOW_SIZE = { width: 1280, height: 820, minWidth: 720, minHeight: 560 } as const;

const VISIBLE_MIN = 64;

export const WindowBounds = {
    fit(saved: WindowBoundsState | null, areas: readonly WorkArea[]): WindowBoundsState | null {
        if (saved === null || areas.length === 0) {
            return null;
        }
        const area = areas.find(
            (candidate) =>
                saved.x + saved.width - VISIBLE_MIN >= candidate.x &&
                saved.x + VISIBLE_MIN <= candidate.x + candidate.width &&
                saved.y >= candidate.y - VISIBLE_MIN &&
                saved.y + VISIBLE_MIN <= candidate.y + candidate.height,
        );
        if (area === undefined) {
            return null;
        }
        const width = Math.round(Math.min(Math.max(saved.width, WINDOW_SIZE.minWidth), area.width));
        const height = Math.round(Math.min(Math.max(saved.height, WINDOW_SIZE.minHeight), area.height));
        const x = Math.round(Math.min(Math.max(saved.x, area.x), area.x + area.width - width));
        const y = Math.round(Math.min(Math.max(saved.y, area.y), area.y + area.height - height));
        return { x, y, width, height };
    },
};
