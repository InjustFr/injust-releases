export const SHEET_FIELD_KEYS = [
    'release.artist',
    'release.songs',
    'release.title',
    'release.date',
    'release.previous',
    'release.label',
    'release.genre',
    'release.subgenre',
    'release.language',
    'release.upc',
    'release.cover',
    'release.ai',
    'track.title',
    'track.version',
    'track.featured',
    'track.songwriters',
    'track.pro',
    'track.producer',
    'track.performers',
    'track.mixing',
    'track.mastering',
    'track.explicit',
    'track.instrumental',
    'track.language',
    'track.isrc',
    'track.duration',
    'track.preview',
    'track.audio',
    'track.lyrics',
    'work.title',
    'work.subtitle',
    'work.genre',
    'work.status',
    'work.publisher',
    'work.origin',
    'work.duration',
    'work.creator',
    'work.role',
    'work.ipi',
    'work.coad',
    'work.share',
    'work.followPhono',
    'work.performer',
    'work.priorUse',
    'work.attachments',
] as const;
export type SheetFieldKey = (typeof SHEET_FIELD_KEYS)[number];

export const SheetFieldState = { Ok: 'ok', Missing: 'missing', Empty: 'empty' } as const;
export type SheetFieldState = (typeof SheetFieldState)[keyof typeof SheetFieldState];

export const SheetCheckLevel = { Note: 'note', File: 'file' } as const;
export type SheetCheckLevel = (typeof SheetCheckLevel)[keyof typeof SheetCheckLevel];

export interface SheetCheck {
    readonly key: string;
    readonly level: SheetCheckLevel;
    readonly params: Readonly<Record<string, string | number>>;
}

export type SheetValue =
    | { readonly type: 'text'; readonly text: string }
    | { readonly type: 'day'; readonly day: string }
    | { readonly type: 'duration'; readonly seconds: number }
    | { readonly type: 'boolean'; readonly value: boolean }
    | { readonly type: 'language'; readonly code: string }
    | { readonly type: 'count'; readonly n: number }
    | { readonly type: 'share'; readonly bp: number }
    | { readonly type: 'file'; readonly name: string; readonly facts: string | null }
    | { readonly type: 'lines'; readonly text: string }
    | { readonly type: 'none' };

export type SheetEditTarget =
    | { readonly type: 'settings-artist' }
    | { readonly type: 'edit-release'; readonly field: 'title' | 'upc' }
    | { readonly type: 'release-date' }
    | { readonly type: 'genres' }
    | { readonly type: 'tracklist' }
    | { readonly type: 'files-tab' }
    | { readonly type: 'song-details'; readonly songId: string; readonly field: 'title' | 'isrc' | 'duration' }
    | { readonly type: 'release-info'; readonly songId: string; readonly field: string }
    | { readonly type: 'credits'; readonly songId: string }
    | { readonly type: 'contributor'; readonly contributorId: string }
    | { readonly type: 'lyrics'; readonly songId: string }
    | { readonly type: 'song-files'; readonly songId: string };

export interface SheetField {
    readonly key: SheetFieldKey;
    readonly value: SheetValue;
    readonly copy: string | null;
    readonly state: SheetFieldState;
    readonly checks: readonly SheetCheck[];
    readonly edit: SheetEditTarget | null;
    readonly subject: { readonly contributorId: string } | null;
}

export const NONE: SheetValue = { type: 'none' };

export interface FieldParts {
    readonly value?: SheetValue;
    readonly copy?: string | null;
    readonly state?: SheetFieldState;
    readonly checks?: readonly SheetCheck[];
    readonly edit?: SheetEditTarget | null;
    readonly subject?: { readonly contributorId: string } | null;
}

export const SheetFields = {
    field(key: SheetFieldKey, parts: FieldParts): SheetField {
        return {
            key,
            value: parts.value ?? NONE,
            copy: parts.copy ?? null,
            state: parts.state ?? SheetFieldState.Ok,
            checks: parts.checks ?? [],
            edit: parts.edit ?? null,
            subject: parts.subject ?? null,
        };
    },

    required(key: SheetFieldKey, value: SheetValue | null, copy: string | null, parts: FieldParts = {}): SheetField {
        return SheetFields.field(key, {
            ...parts,
            value: value ?? NONE,
            copy: value === null ? null : copy,
            state: value === null ? SheetFieldState.Missing : (parts.state ?? SheetFieldState.Ok),
        });
    },

    optional(key: SheetFieldKey, value: SheetValue | null, copy: string | null, parts: FieldParts = {}): SheetField {
        return SheetFields.field(key, {
            ...parts,
            value: value ?? NONE,
            copy: value === null ? null : copy,
            state: value === null ? SheetFieldState.Empty : (parts.state ?? SheetFieldState.Ok),
        });
    },

    check(key: string, params: Readonly<Record<string, string | number>> = {}, level: SheetCheckLevel = SheetCheckLevel.Note): SheetCheck {
        return { key, level, params };
    },

    text(text: string | null): SheetValue | null {
        return text === null || text === '' ? null : { type: 'text', text };
    },
};
