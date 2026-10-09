import type { Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';
import type { Clip } from './Clip';
import type { PostKey } from './PostKey';

export interface ClipRepository {
    of(linkId: Id<'FileLink'>, now: Instant): Clip;
    save(clip: Clip): void;
    byPostKey(key: PostKey): Clip[];
    releasePicks(key: PostKey, now: Instant): Id<'FileLink'>[];
    all(): Clip[];
}
