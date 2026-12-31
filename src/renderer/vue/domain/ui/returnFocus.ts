export interface FocusTarget {
    readonly isConnected: boolean;
    focus(): void;
}

export interface ReturnFocus {
    set(target: FocusTarget | null): void;
    take(): FocusTarget | null;
    clear(): void;
}

export function createReturnFocus(): ReturnFocus {
    let current: FocusTarget | null = null;
    return {
        set: (target) => {
            current = target;
        },
        take: () => {
            const target = current;
            current = null;
            return target?.isConnected === true ? target : null;
        },
        clear: () => {
            current = null;
        },
    };
}
