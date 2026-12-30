import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import type { Clip } from './Clip';
import type { PostKey } from './PostKey';

export interface ClipRepository {
    of(linkId: Id<'FileLink'>, now: Instant): Clip;
    save(clip: Clip): void;
    byPostKey(key: PostKey): Clip[];
    releasePicks(key: PostKey, now: Instant): Id<'FileLink'>[];
    all(): Clip[];
}
