import type { LinkTargetType } from '../../../Library/Domain/LinkTarget';
import type { Id } from '../../../Shared/Domain/Id';

export type SongSideTarget = typeof LinkTargetType.Song | typeof LinkTargetType.Stage;

export interface AttachFileLink {
    readonly linkId: Id<'FileLink'>;
    readonly target: { readonly type: SongSideTarget; readonly id: string };
}
