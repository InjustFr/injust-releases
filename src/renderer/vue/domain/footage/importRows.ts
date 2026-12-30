import type { ClipImportFileRequest } from '../../../../contract/channels';
import type { ClipImportRowView, PostKind } from '../../../../contract/views';

export interface ImportTags {
    songId: string | null;
    kind: PostKind | null;
}

export interface ImportChoice {
    selected: Set<string>;
    tags: Map<string, ImportTags>;
}

export function newRows(rows: readonly ClipImportRowView[]): ClipImportRowView[] {
    return rows.filter((row) => row.state === 'new');
}

export function libraryRows(rows: readonly ClipImportRowView[]): ClipImportRowView[] {
    return rows.filter((row) => row.state === 'in_library');
}

export function initialChoice(rows: readonly ClipImportRowView[]): ImportChoice {
    const fresh = newRows(rows);
    return {
        selected: new Set(fresh.map((row) => row.path)),
        tags: new Map(fresh.map((row) => [row.path, { songId: row.guess.songId, kind: row.guess.kind }])),
    };
}

export function importFiles(rows: readonly ClipImportRowView[], choice: ImportChoice): ClipImportFileRequest[] {
    return newRows(rows)
        .filter((row) => choice.selected.has(row.path))
        .map((row) => {
            const tags = choice.tags.get(row.path) ?? { songId: null, kind: null };
            return { path: row.path, songId: tags.songId, kind: tags.kind };
        });
}

export function tagTicked<K extends keyof ImportTags>(choice: ImportChoice, field: K, value: ImportTags[K]): ImportChoice {
    const tags = new Map(choice.tags);
    for (const path of choice.selected) {
        tags.set(path, { ...(tags.get(path) ?? { songId: null, kind: null }), [field]: value });
    }
    return { ...choice, tags };
}

export function fileName(path: string): string {
    return path.slice(path.lastIndexOf('/') + 1);
}
