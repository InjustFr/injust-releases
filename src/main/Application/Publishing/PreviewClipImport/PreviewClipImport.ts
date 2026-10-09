import type { ClipImportTarget } from '../ClipImportTargets';

export interface PreviewClipImport {
    readonly target: ClipImportTarget;
    readonly folder: string;
}
