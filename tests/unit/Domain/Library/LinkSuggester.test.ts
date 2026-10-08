import { describe, expect, it } from 'vitest';
import { LinkSuggester, type WalkedEntry } from '../../../../src/main/Domain/Library/LinkSuggester';

const dir = (path: string): WalkedEntry => ({ path, name: path.slice(path.lastIndexOf('/') + 1), isDirectory: true });
const file = (path: string): WalkedEntry => ({ path, name: path.slice(path.lastIndexOf('/') + 1), isDirectory: false });

const catalogue = {
    releases: [
        { id: 'release-dm', title: 'Darkest Memories' },
        { id: 'release-ep', title: 'Untitled EP' },
    ],
    songs: [
        { id: 'song-dm', title: 'Darkest Memories' },
        { id: 'song-dark', title: 'Dark' },
        { id: 'song-bm', title: 'Break Me' },
        { id: 'song-bma', title: 'Break Me Again' },
    ],
};

const entries = [
    dir('/N/Darkest Memories Release'),
    file('/N/Darkest Memories Release/Darkest Memories - Mastering03.wav'),
    file('/N/Darkest Memories Release/Artwork Darkest Memories v2.png'),
    file('/N/Darkest Memories Release/shoot/photo.jpg'),
    file('/N/Darkest Memories Release/cover.xcf'),
    dir('/N/untitled ep'),
    dir('/N/wetransfer_break-me_master02'),
    file('/N/wetransfer_break-me_master02/Break me_Master02.wav'),
    file('/N/Break Me Again - Master 1.wav'),
    file('/N/Break Me - mix 3.wav'),
    file('/N/Dark - Master.mp3'),
    file('/N/notes.md'),
];

describe('LinkSuggester (I7)', () => {
    it('proposes release folders, their images and masters named after a song', () => {
        const suggestions = LinkSuggester.suggest(entries, catalogue, new Set());
        expect(
            suggestions.map((suggestion) => [
                suggestion.path,
                suggestion.kind,
                suggestion.version,
                suggestion.target.id,
                suggestion.reason,
            ]),
        ).toEqual([
            ['/N/Darkest Memories Release', 'folder', null, 'release-dm', 'release_folder'],
            ['/N/untitled ep', 'folder', null, 'release-ep', 'release_folder'],
            ['/N/Darkest Memories Release/Darkest Memories - Mastering03.wav', 'master', 3, 'song-dm', 'master_name'],
            ['/N/Darkest Memories Release/Artwork Darkest Memories v2.png', 'artwork', null, 'release-dm', 'artwork_name'],
            ['/N/Darkest Memories Release/shoot/photo.jpg', 'visual', null, 'release-dm', 'image_in_release_folder'],
            ['/N/Darkest Memories Release/cover.xcf', 'artwork', null, 'release-dm', 'artwork_name'],
            ['/N/wetransfer_break-me_master02/Break me_Master02.wav', 'master', 2, 'song-bm', 'master_name'],
            ['/N/Break Me Again - Master 1.wav', 'master', 1, 'song-bma', 'master_name'],
            ['/N/Dark - Master.mp3', 'master', null, 'song-dark', 'master_name'],
        ]);
    });

    it('never proposes a path already linked to that target', () => {
        const linked = new Set([
            LinkSuggester.linkedKey('release', 'release-dm', '/N/Darkest Memories Release'),
            LinkSuggester.linkedKey('song', 'song-bm', '/N/wetransfer_break-me_master02/Break me_Master02.wav'),
        ]);
        const paths = LinkSuggester.suggest(entries, catalogue, linked).map((suggestion) => suggestion.path);
        expect(paths).not.toContain('/N/Darkest Memories Release');
        expect(paths).not.toContain('/N/wetransfer_break-me_master02/Break me_Master02.wav');
        expect(paths).toContain('/N/Darkest Memories Release/Artwork Darkest Memories v2.png');
    });

    it('proposes nothing for an empty catalogue', () => {
        expect(LinkSuggester.suggest(entries, { releases: [], songs: [] }, new Set())).toEqual([]);
    });
});
