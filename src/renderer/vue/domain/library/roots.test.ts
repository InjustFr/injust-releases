import { describe, expect, it } from 'vitest';
import { baseName, folderCrumbs, missingRoots, parentName, pathCrumbs, rootNameFor } from './roots';

describe('library roots', () => {
    it('reads the folder and parent names of a path', () => {
        expect(baseName('/Users/louis/Nextcloud/Injust')).toBe('Injust');
        expect(parentName('/Users/louis/Nextcloud/Injust')).toBe('Nextcloud');
        expect(baseName('/')).toBe('');
        expect(parentName('/Volumes')).toBe('');
    });

    it('names a new root after its parent folder, as the add dialog suggests', () => {
        expect(rootNameFor('/Users/louis/Nextcloud/Injust', [], 'parent')).toBe('Nextcloud');
        expect(rootNameFor('/Users/louis/Nextcloud/Injust', ['nextcloud'], 'parent')).toBe('Injust');
    });

    it('names an added folder after itself on the welcome page, falling back to its parent', () => {
        expect(rootNameFor('/Volumes/Studio/Songs', ['Music'], 'folder')).toBe('Songs');
        expect(rootNameFor('/Volumes/Studio/Songs', ['songs'], 'folder')).toBe('Studio');
    });

    it('numbers the name when both are taken, and keeps it within 60 characters', () => {
        expect(rootNameFor('/a/Injust', ['Injust', 'a'], 'folder')).toBe('Injust 2');
        expect(rootNameFor('/a/Injust', ['Injust', 'a', 'Injust 2'], 'folder')).toBe('Injust 3');
        const long = 'x'.repeat(80);
        expect(rootNameFor(`/${long}`, [], 'folder')).toHaveLength(60);
        expect(rootNameFor(`/${long}`, ['x'.repeat(60)], 'folder')).toBe(`${'x'.repeat(58)} 2`);
    });

    it('shows a folder by its root name and the path below it', () => {
        const roots = [
            { name: 'Music', path: '/Users/louis/Music/Injust' },
            { name: 'Nextcloud', path: '/Users/louis/Nextcloud/Injust' },
        ];
        expect(folderCrumbs('/Users/louis/Music/Injust', roots)).toEqual(['Music']);
        expect(folderCrumbs('/Users/louis/Music/Injust/02 - Album', roots)).toEqual(['Music', '02 - Album']);
        expect(folderCrumbs('/Users/louis/Music/Injustice', roots)).toEqual(['Users', 'louis', 'Music', 'Injustice']);
    });

    it('shows a folder path as crumbs without the home sign', () => {
        expect(pathCrumbs('/Users/louis/Nextcloud/Injust/backup', '~/Nextcloud/Injust/backup')).toEqual(['Nextcloud', 'Injust', 'backup']);
        expect(pathCrumbs('/Volumes/Backup', null)).toEqual(['Volumes', 'Backup']);
    });

    it('lists the roots that are not found', () => {
        expect(missingRoots([{ exists: true }, { exists: false }])).toEqual([{ exists: false }]);
    });
});
