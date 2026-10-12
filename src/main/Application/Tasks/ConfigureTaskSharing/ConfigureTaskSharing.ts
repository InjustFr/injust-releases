import type { TaskTarget } from '../../../Domain/Tasks/TaskTarget';

export interface ConfigureTaskSharing {
    readonly enabled: boolean;
    readonly target: TaskTarget | null;
    readonly url: string | null;
    readonly sealedToken: string | null;
}
