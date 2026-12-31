import type { StatSource } from '../../Domain/StatSource';

export interface DisconnectStats {
    readonly platform: StatSource;
}
