import type { Appearance, Language, SessionView, SettingsView } from './views';

export type ChannelKind = 'query' | 'scan' | 'command' | 'action';

export type Licence = 'electron' | 'chromium';

export interface ChannelMap {
    'show-session': { request: Record<string, never>; response: SessionView };
    'show-settings': { request: Record<string, never>; response: SettingsView };
    'choose-language': { request: { language: Language | null }; response: SessionView };
    'choose-appearance': { request: { appearance: Appearance }; response: SessionView };
    'open-external': { request: { url: string }; response: null };
    'open-licences': { request: { which: Licence }; response: null };
}

export const CHANNELS = {
    'show-session': 'query',
    'show-settings': 'query',
    'choose-language': 'command',
    'choose-appearance': 'command',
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
