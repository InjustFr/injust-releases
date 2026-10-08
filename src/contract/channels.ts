import type { Appearance, CreatedView, Language, SessionView, SettingsView, SongDetailView, SongsView, WorkStatus } from './views';

export type ChannelKind = 'query' | 'scan' | 'command' | 'action';

export type Licence = 'electron' | 'chromium';

export interface ChannelMap {
    'show-session': { request: Record<string, never>; response: SessionView };
    'show-settings': { request: Record<string, never>; response: SettingsView };
    'choose-language': { request: { language: Language | null }; response: SessionView };
    'choose-appearance': { request: { appearance: Appearance }; response: SessionView };
    'list-songs': { request: Record<string, never>; response: SongsView };
    'show-song': { request: { id: string }; response: SongDetailView };
    'create-song': { request: { title: string }; response: CreatedView };
    'edit-song': {
        request: {
            id: string;
            title: string;
            bpm: number | null;
            key: string | null;
            tuning: string | null;
            durationSeconds: number | null;
            isrc: string | null;
            notes: string | null;
        };
        response: SongDetailView;
    };
    'delete-song': { request: { id: string }; response: null };
    'shelve-song': { request: { id: string }; response: SongDetailView };
    'unshelve-song': { request: { id: string }; response: SongDetailView };
    'set-stage-status': { request: { stageId: string; status: WorkStatus }; response: SongDetailView };
    'add-stage': { request: { songId: string; title: string; position: number | null }; response: SongDetailView };
    'rename-stage': { request: { stageId: string; title: string | null }; response: SongDetailView };
    'describe-stage': { request: { stageId: string; notes: string | null }; response: SongDetailView };
    'reorder-stages': { request: { songId: string; stageIds: string[] }; response: SongDetailView };
    'remove-stage': { request: { stageId: string }; response: SongDetailView };
    'complete-song-stages': { request: { songId: string }; response: SongDetailView };
    'choose-final-master': { request: { songId: string; linkId: string | null }; response: SongDetailView };
    'open-external': { request: { url: string }; response: null };
    'open-licences': { request: { which: Licence }; response: null };
}

export const CHANNELS = {
    'show-session': 'query',
    'show-settings': 'query',
    'choose-language': 'command',
    'choose-appearance': 'command',
    'list-songs': 'query',
    'show-song': 'query',
    'create-song': 'command',
    'edit-song': 'command',
    'delete-song': 'command',
    'shelve-song': 'command',
    'unshelve-song': 'command',
    'set-stage-status': 'command',
    'add-stage': 'command',
    'rename-stage': 'command',
    'describe-stage': 'command',
    'reorder-stages': 'command',
    'remove-stage': 'command',
    'complete-song-stages': 'command',
    'choose-final-master': 'command',
    'open-external': 'action',
    'open-licences': 'action',
} as const satisfies Record<keyof ChannelMap, ChannelKind>;

export type ChannelName = keyof ChannelMap;
export type ChannelOfKind<K extends ChannelKind> = { [C in ChannelName]: (typeof CHANNELS)[C] extends K ? C : never }[ChannelName];
export type QueryChannelName = ChannelOfKind<'query'>;
export type ScanChannelName = ChannelOfKind<'scan'>;
export type ReadChannelName = ChannelOfKind<'query' | 'scan'>;
export type CommandChannelName = ChannelOfKind<'command'>;
export type ActionChannelName = ChannelOfKind<'action'>;
export type RequestOf<C extends ChannelName> = ChannelMap[C]['request'];
export type ResponseOf<C extends ChannelName> = ChannelMap[C]['response'];

export const EVENT_CHANNEL = 'injust:event';
