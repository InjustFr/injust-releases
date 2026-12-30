import { describe, expect, it } from 'vitest';
import type { LibraryRootView } from '../../../../contract/views';
import { fileLink } from '../../testing/fixtures';
import { missingRootOf, missingRootsOf } from './rootMissing';

const root = (over: Partial<LibraryRootView> = {}): LibraryRootView => ({
    id: 'nextcloud',
    name: 'Nextcloud',
    path: '/Users/test/Nextcloud/Injust',
    displayPath: '~/Nextcloud/Injust',
    exists: true,
    linkCount: 3,
    missingCount: 0,
    ...over,
});

describe('missing library roots (§10.16)', () => {
    it('names the root a file lives in when that root is gone', () => {
        const roots = missingRootsOf({
            roots: [root({ exists: false }), root({ id: 'music', name: 'Music', displayPath: '~/Music/Injust' })],
        });
        expect(missingRootOf(fileLink({ root: { id: 'nextcloud', name: 'Nextcloud' } }), roots)).toEqual({
            name: 'Nextcloud',
            path: '~/Nextcloud/Injust',
        });
        expect(missingRootOf(fileLink({ root: { id: 'music', name: 'Music' } }), roots)).toBeNull();
        expect(missingRootOf(fileLink({ root: null }), roots)).toBeNull();
    });

    it('knows no missing root before the library is loaded', () => {
        expect(missingRootOf(fileLink({ root: { id: 'nextcloud', name: 'Nextcloud' } }), missingRootsOf(null))).toBeNull();
    });
});
