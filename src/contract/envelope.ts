export interface Violation {
    path: string;
    key: string;
}

export interface ErrorView {
    type: string;
    params: Record<string, string | number>;
    violations: Violation[];
}

export type Envelope<T> = { ok: true; data: T } | { ok: false; error: ErrorView };
