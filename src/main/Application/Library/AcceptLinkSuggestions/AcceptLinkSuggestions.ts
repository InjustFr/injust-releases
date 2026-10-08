import type { FileKind } from '../../../Domain/Library/FileKind';
import type { LinkTarget } from '../../../Domain/Library/LinkTarget';

export interface AcceptedSuggestion {
    readonly path: string;
    readonly kind: FileKind;
    readonly version: number | null;
    readonly target: LinkTarget;
}

export interface AcceptLinkSuggestions {
    readonly items: readonly AcceptedSuggestion[];
}
