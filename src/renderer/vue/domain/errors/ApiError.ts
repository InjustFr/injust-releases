import type { ErrorView, Violation } from '../../../../contract/envelope';

export class ApiError extends Error {
    readonly type: string;
    readonly params: Record<string, string | number>;
    readonly violations: Violation[];

    constructor(error: ErrorView, message: string) {
        super(message);
        this.name = 'ApiError';
        this.type = error.type;
        this.params = error.params;
        this.violations = error.violations;
    }

    get fieldErrors(): Record<string, string> {
        return Object.fromEntries(this.violations.map((violation) => [violation.path, violation.key]));
    }

    isNotFound(): boolean {
        return this.type.startsWith('shared.not_found.');
    }
}
