import type { PostKind } from '../../../Domain/Publishing/PostKind';
import type { Id } from '../../../Domain/Shared/Id';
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
