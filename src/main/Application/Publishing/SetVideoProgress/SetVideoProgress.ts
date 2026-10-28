import type { PostKey } from '../../../Domain/Publishing/PostKey';
import type { VideoProgress } from '../../../Domain/Publishing/VideoProgress';

export interface SetVideoProgress {
    readonly keys: readonly PostKey[];
    readonly progress: VideoProgress;
}
