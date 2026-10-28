import { describe, expect, it } from 'vitest';
import { kindGroups, kindNameKey } from './kinds';
import { POST_KINDS } from './postKinds';

describe('kinds of video in the post editor', () => {
    it('groups the song’s phase list, the other kinds, then the by-hand kinds, each kind once', () => {
        const groups = kindGroups('catalogue');
        expect(groups.map((group) => group.key)).toEqual(['usual', 'other', 'byHand']);
        expect(groups[0]?.kinds[0]).toBe('audio_snippet');
        expect(groups[2]?.kinds).toEqual(['reaction_stitch', 'milestone']);
        expect(groups.flatMap((group) => group.kinds).sort()).toEqual(POST_KINDS.map((row) => row.key).sort());
    });

    it('has no usual group for a post without a song', () => {
        expect(kindGroups(null).map((group) => group.key)).toEqual(['other', 'byHand']);
    });

    it('names a post without a kind a video', () => {
        expect(kindNameKey(null)).toBe('publishing.video');
        expect(kindNameKey('performance')).toBe('postKinds.performance.name');
    });
});
