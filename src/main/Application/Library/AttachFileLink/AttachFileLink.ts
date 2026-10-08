import type { LinkTargetType } from '../../../Domain/Library/LinkTarget';
import type { Id } from '../../../Domain/Shared/Id';

export type SongSideTarget = typeof LinkTargetType.Song | typeof LinkTargetType.Stage;

export interface AttachFileLink {
    readonly linkId: Id<'FileLink'>;
    readonly target: { readonly type: SongSideTarget; readonly id: string };
}
