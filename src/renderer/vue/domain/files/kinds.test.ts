import { describe, expect, it } from 'vitest';
import { isVersioned, kindAllowed, kindsFor } from './kinds';

describe('file kinds', () => {
    it('follows F3 for each target', () => {
        expect(kindsFor('song')).toEqual([
            'folder',
            'logic_project',
            'voice_memo',
            'demo',
            'mix',
            'master',
            'stems',
            'visual',
            'lyrics',
            'notes',
            'other',
        ]);
        expect(kindsFor('stage')).toEqual(['logic_project', 'voice_memo', 'demo', 'mix', 'stems', 'visual', 'lyrics', 'notes', 'other']);
        expect(kindsFor('release')).toEqual(['folder', 'artwork', 'visual', 'notes', 'other']);
        expect(kindsFor('plan_step')).toEqual(['folder', 'mix', 'artwork', 'visual', 'notes', 'other']);
        expect(kindAllowed('master', 'stage')).toBe(false);
    });

    it('versions masters, mixes and demos only', () => {
        expect(isVersioned('master')).toBe(true);
        expect(isVersioned('demo')).toBe(true);
        expect(isVersioned('stems')).toBe(false);
    });
});
