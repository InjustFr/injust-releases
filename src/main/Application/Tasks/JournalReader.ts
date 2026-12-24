export type JournalRead = { readonly type: 'unchanged' } | { readonly type: 'missing' } | { readonly type: 'read'; readonly text: string };

export interface JournalReader {
    read(): Promise<JournalRead>;
}
