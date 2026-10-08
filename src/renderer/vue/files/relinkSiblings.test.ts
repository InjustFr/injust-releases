import { describe, expect, it } from 'vitest';
import { relinkSiblings, type SiblingCandidate } from './relinkSiblings';

const file = (id: string, absolutePath: string, missing = true): SiblingCandidate => ({
    id,
    name: absolutePath.slice(absolutePath.lastIndexOf('/') + 1),
    absolutePath,
    missing,
});

describe('relinkSiblings', () => {
    const fixed = file('a', '/Music/She needs help/Bounces/SNH mix 1.aif');

    it('proposes the other missing files of the old folder in the chosen folder', () => {
        const visible = [
            fixed,
            file('b', '/Music/She needs help/Bounces/SNH mix 2.aif'),
            file('b', '/Music/She needs help/Bounces/SNH mix 2.aif'),
            file('c', '/Music/She needs help/Bounces/SNH mix 3.aif', false),
            file('d', '/Music/She needs help/Other/SNH mix 4.aif'),
            file('e', '/Music/She needs help/Bounces/Deeper/SNH mix 5.aif'),
        ];
        expect(relinkSiblings(fixed, '/Music/Archive/Old bounces/SNH mix 1.aif', visible)).toEqual([
            { linkId: 'b', name: 'SNH mix 2.aif', path: '/Music/Archive/Old bounces/SNH mix 2.aif' },
        ]);
    });

    it('proposes nothing when the file stayed in its folder', () => {
        expect(
            relinkSiblings(fixed, '/Music/She needs help/Bounces/SNH mix 1 copy.aif', [file('b', '/Music/She needs help/Bounces/x.aif')]),
        ).toEqual([]);
    });

    it('handles files at the top of the disk', () => {
        expect(relinkSiblings(file('a', '/a.wav'), '/Volumes/a.wav', [file('b', '/b.wav')])).toEqual([
            { linkId: 'b', name: 'b.wav', path: '/Volumes/b.wav' },
        ]);
    });
});
