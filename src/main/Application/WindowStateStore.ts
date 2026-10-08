export interface WindowBoundsState {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface WindowStateStore {
    load(): WindowBoundsState | null;
    save(bounds: WindowBoundsState): void;
}
