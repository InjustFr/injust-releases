import type { AcceptedSuggestionRequest } from '../../../../contract/channels';
import type { LinkSuggestionView } from '../../../../contract/views';

export interface SuggestionGroup {
    key: string;
    target: LinkSuggestionView['target'];
    suggestions: LinkSuggestionView[];
}

const targetKey = (target: LinkSuggestionView['target']): string => `${target.type}:${target.id}`;

export function suggestionGroups(suggestions: readonly LinkSuggestionView[]): SuggestionGroup[] {
    const groups = new Map<string, SuggestionGroup>();
    for (const suggestion of suggestions) {
        const key = targetKey(suggestion.target);
        const group = groups.get(key) ?? { key, target: suggestion.target, suggestions: [] };
        group.suggestions.push(suggestion);
        groups.set(key, group);
    }
    return [...groups.values()];
}

export function defaultSuggestionSelection(suggestions: readonly LinkSuggestionView[]): Set<string> {
    const newest = new Map<string, number>();
    for (const suggestion of suggestions) {
        if (suggestion.kind === 'master' && suggestion.version !== null) {
            const key = targetKey(suggestion.target);
            newest.set(key, Math.max(newest.get(key) ?? 0, suggestion.version));
        }
    }
    return new Set(
        suggestions
            .filter(
                (suggestion) =>
                    suggestion.kind !== 'master' ||
                    suggestion.version === null ||
                    suggestion.version >= (newest.get(targetKey(suggestion.target)) ?? 0),
            )
            .map((suggestion) => suggestion.key),
    );
}

export function acceptedItems(suggestions: readonly LinkSuggestionView[], selection: ReadonlySet<string>): AcceptedSuggestionRequest[] {
    return suggestions
        .filter((suggestion) => selection.has(suggestion.key))
        .map((suggestion) => ({
            path: suggestion.path,
            kind: suggestion.kind,
            version: suggestion.version,
            target: { type: suggestion.target.type, id: suggestion.target.id },
        }));
}

export function songsGainingMasters(suggestions: readonly LinkSuggestionView[], selection: ReadonlySet<string>): string[] {
    return [
        ...new Set(
            suggestions
                .filter((suggestion) => selection.has(suggestion.key) && suggestion.kind === 'master' && suggestion.target.type === 'song')
                .map((suggestion) => suggestion.target.id),
        ),
    ];
}
