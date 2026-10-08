import type { Instant } from '../../Domain/Shared/Instant';

export interface Dump {
    readonly json: string;
    readonly rows: number;
}

export interface DataDump {
    export(appVersion: string, now: Instant): Dump;
}
