import type { Instant } from '../../Shared/Domain/Instant';

export interface Dump {
    readonly json: string;
    readonly rows: number;
}

export interface DataDump {
    export(appVersion: string, now: Instant): Dump;
}
