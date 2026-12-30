import type { PostKey } from '../../Domain/PostKey';
import type { VideoProgress } from '../../Domain/VideoProgress';

export interface SetVideoProgress {
    readonly keys: readonly PostKey[];
    readonly progress: VideoProgress;
}
