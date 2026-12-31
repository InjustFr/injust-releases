import type { PostKind } from '../../Domain/PostKind';
import type { Id } from '../../../Shared/Domain/Id';
import type { ClipImportTarget } from '../ClipImportTargets';

export interface ClipImportFile {
    readonly path: string;
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
}

export interface ImportClips {
    readonly target: ClipImportTarget;
    readonly folder: string;
    readonly files: readonly ClipImportFile[];
    readonly linkFolder: boolean;
}
