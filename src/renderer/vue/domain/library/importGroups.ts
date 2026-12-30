import type { ImportCandidateView, ImportClassification, LibraryRootView } from '../../../../contract/views';

export type ImportGroup = 'song' | 'matched' | 'variant' | 'collection' | 'already_imported' | 'skipped';

export const IMPORT_GROUPS: readonly ImportGroup[] = ['song', 'matched', 'variant', 'collection', 'already_imported', 'skipped'];

export const groupOf = (classification: ImportClassification): ImportGroup =>
    classification === 'empty' || classification === 'unreadable' ? 'skipped' : classification;

export const isSelectable = (classification: ImportClassification): boolean =>
    classification === 'song' || classification === 'matched' || classification === 'variant';

export interface CandidateGroup {
    group: ImportGroup;
    candidates: ImportCandidateView[];
}

export function importGroups(candidates: readonly ImportCandidateView[]): CandidateGroup[] {
    return IMPORT_GROUPS.map((group) => ({
        group,
        candidates: candidates.filter((candidate) => groupOf(candidate.classification) === group),
    })).filter((entry) => entry.candidates.length > 0);
}

export function defaultSelection(candidates: readonly ImportCandidateView[]): Set<string> {
    return new Set(
        candidates
            .filter((candidate) => candidate.selectedByDefault && isSelectable(candidate.classification))
            .map((candidate) => candidate.name),
    );
}

export function selectedNames(candidates: readonly ImportCandidateView[], selection: ReadonlySet<string>): string[] {
    return candidates
        .filter((candidate) => isSelectable(candidate.classification) && selection.has(candidate.name))
        .map((candidate) => candidate.name);
}

const named = (root: Pick<LibraryRootView, 'name'>, name: string): boolean => root.name.toLocaleLowerCase() === name;

export function defaultImportRoot<R extends Pick<LibraryRootView, 'name' | 'exists'>>(roots: readonly R[]): R | null {
    const present = roots.filter((root) => root.exists);
    return present.find((root) => named(root, 'music')) ?? present[0] ?? null;
}

export function suggestionRoot<R extends Pick<LibraryRootView, 'name' | 'path' | 'exists'>>(
    roots: readonly R[],
    folder: string | null,
): R | null {
    const present = roots.filter((root) => root.exists);
    const holds = (root: R): boolean => folder !== null && (folder === root.path || folder.startsWith(`${root.path}/`));
    return present.find((root) => named(root, 'nextcloud')) ?? present.find((root) => !holds(root)) ?? present[0] ?? null;
}
