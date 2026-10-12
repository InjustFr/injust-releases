export type JournalRead =
    | { readonly type: 'unchanged' }
    | { readonly type: 'missing' }
    | { readonly type: 'read'; readonly text: string }
    | { readonly type: 'failed'; readonly issue: 'token_refused' | 'unreachable' };

export interface JournalReader {
    read(): Promise<JournalRead>;
}
