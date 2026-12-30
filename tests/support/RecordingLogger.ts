import type { Logger } from '../../src/main/Shared/Application/Logger';

export class RecordingLogger implements Logger {
    readonly infos: string[] = [];
    readonly errors: { message: string; error: unknown }[] = [];

    info(message: string): void {
        this.infos.push(message);
    }

    error(message: string, error?: unknown): void {
        this.errors.push({ message, error });
    }
}
