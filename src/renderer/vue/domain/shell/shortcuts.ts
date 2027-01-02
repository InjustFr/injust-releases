export type ShortcutGroup = 'everywhere' | 'player' | 'rows' | 'tracklist' | 'lists' | 'footage' | 'stats' | 'series' | 'sheet' | 'review';

export interface Shortcut {
    keys: readonly (readonly string[])[];
    label: string;
}

export const SHORTCUTS: Readonly<Record<ShortcutGroup, readonly Shortcut[]>> = {
    everywhere: [
        { keys: [['⌘', '1']], label: 'shortcuts.goNext' },
        { keys: [['⌘', '2']], label: 'shortcuts.goReleases' },
        { keys: [['⌘', '3']], label: 'shortcuts.goSongs' },
        { keys: [['⌘', '4']], label: 'shortcuts.goPublishing' },
        { keys: [['⌘', '5']], label: 'shortcuts.goLibrary' },
        { keys: [['⌘', ',']], label: 'shortcuts.settings' },
        { keys: [['⌘', 'N']], label: 'shortcuts.addSong' },
        { keys: [['⇧', '⌘', 'N']], label: 'shortcuts.newRelease' },
        { keys: [['⇧', '⌘', 'I']], label: 'shortcuts.importFolders' },
        { keys: [['⌘', 'L']], label: 'shortcuts.linkFiles' },
        { keys: [['⇧', '⌘', 'B']], label: 'shortcuts.backUpNow' },
        { keys: [['⌘', '[']], label: 'shortcuts.back' },
        { keys: [['⌘', ']']], label: 'shortcuts.forward' },
        { keys: [['⌃', '⌘', 'S']], label: 'shortcuts.sidebar' },
        { keys: [['⌘', 'F'], ['/']], label: 'shortcuts.focusFilter' },
        { keys: [['n']], label: 'shortcuts.focusComposer' },
        { keys: [['n']], label: 'shortcuts.addPost' },
        { keys: [['?'], ['⌘', '/']], label: 'shortcuts.showShortcuts' },
        { keys: [['Esc']], label: 'shortcuts.closeOverlay' },
        {
            keys: [
                ['⌘', '⌥', '1'],
                ['⌘', '⌥', '2'],
                ['⌘', '⌥', '3'],
                ['⌘', '⌥', '4'],
            ],
            label: 'shortcuts.releaseTabs',
        },
    ],
    player: [
        { keys: [['Space']], label: 'shortcuts.playPause' },
        { keys: [['←']], label: 'shortcuts.back5' },
        { keys: [['→']], label: 'shortcuts.forward5' },
        { keys: [['a']], label: 'shortcuts.listenA' },
        { keys: [['b']], label: 'shortcuts.listenB' },
    ],
    rows: [
        { keys: [['↑'], ['↓']], label: 'shortcuts.moveRows' },
        { keys: [['Space']], label: 'shortcuts.toggleDone' },
        { keys: [['Space']], label: 'shortcuts.postPublished' },
        { keys: [['p']], label: 'shortcuts.inProgress' },
        { keys: [['s']], label: 'shortcuts.skip' },
        { keys: [['↩']], label: 'shortcuts.openDetails' },
        { keys: [['r']], label: 'shortcuts.rename' },
        { keys: [['l']], label: 'shortcuts.link' },
        { keys: [['m']], label: 'shortcuts.movePost' },
        { keys: [['⌫']], label: 'shortcuts.remove' },
        {
            keys: [
                ['⌥', '↑'],
                ['⌥', '↓'],
            ],
            label: 'shortcuts.move',
        },
    ],
    tracklist: [
        { keys: [['↩']], label: 'shortcuts.openSong' },
        { keys: [['Space']], label: 'shortcuts.playFinal' },
        {
            keys: [
                ['⌥', '↑'],
                ['⌥', '↓'],
            ],
            label: 'shortcuts.reorder',
        },
        { keys: [['⌫']], label: 'shortcuts.removeTrack' },
    ],
    lists: [
        { keys: [['↑'], ['↓']], label: 'shortcuts.moveRows' },
        { keys: [['←'], ['→']], label: 'shortcuts.shelfMove' },
        { keys: [['↩']], label: 'shortcuts.open' },
        { keys: [['Space']], label: 'shortcuts.toggleCheck' },
    ],
    footage: [
        { keys: [['↩']], label: 'footage.shortcuts.open' },
        { keys: [['Space']], label: 'footage.shortcuts.quickLook' },
        { keys: [['t']], label: 'footage.shortcuts.tag' },
        { keys: [['p']], label: 'footage.shortcuts.pick' },
    ],
    stats: [
        {
            keys: [
                ['⌘', '⌥', '1'],
                ['⌘', '⌥', '2'],
                ['⌘', '⌥', '3'],
                ['⌘', '⌥', '4'],
            ],
            label: 'stats.shortcuts.tabs',
        },
        { keys: [['s']], label: 'stats.shortcuts.song' },
        { keys: [['o']], label: 'stats.shortcuts.post' },
        { keys: [['i']], label: 'stats.shortcuts.ignore' },
    ],
    series: [{ keys: [['n']], label: 'series.shortcuts.newSeries' }],
    sheet: [
        { keys: [['c']], label: 'sheet.shortcuts.copy' },
        { keys: [['↩']], label: 'sheet.shortcuts.edit' },
    ],
    review: [
        { keys: [['n']], label: 'songs.review.shortcuts.next' },
        { keys: [['p']], label: 'songs.review.shortcuts.previous' },
        { keys: [['Space']], label: 'shortcuts.playPause' },
        { keys: [['1'], ['2'], ['3']], label: 'songs.review.shortcuts.take' },
        { keys: [['4'], ['5'], ['6']], label: 'songs.review.shortcuts.closeness' },
        { keys: [['Esc']], label: 'songs.review.shortcuts.close' },
    ],
};

const OWN_TITLES: Partial<Record<ShortcutGroup, string>> = {
    footage: 'footage.shortcuts.group',
    stats: 'stats.shortcuts.group',
    series: 'series.shortcuts.group',
    sheet: 'sheet.shortcuts.group',
    review: 'songs.review.shortcuts.group',
};

export const groupTitle = (group: ShortcutGroup): string => OWN_TITLES[group] ?? `shortcuts.group.${group}`;

export const SHORTCUT_GROUPS = Object.keys(SHORTCUTS) as ShortcutGroup[];

export function isShortcutsKey(event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey'>): boolean {
    return event.key === '?' && !event.metaKey && !event.ctrlKey && !event.altKey;
}
