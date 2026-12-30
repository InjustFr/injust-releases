import type { FileKind } from '../../Domain/FileKind';
import type { LinkTarget } from '../../Domain/LinkTarget';

export interface AcceptedSuggestion {
    readonly path: string;
    readonly kind: FileKind;
    readonly version: number | null;
    readonly target: LinkTarget;
}

export interface AcceptLinkSuggestions {
    readonly items: readonly AcceptedSuggestion[];
}
