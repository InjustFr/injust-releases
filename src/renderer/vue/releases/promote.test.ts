import { describe, expect, it } from 'vitest';
import { promoteHint, type PromoteSource } from './promote';

const ep = (over: Partial<PromoteSource> = {}): PromoteSource => ({
    title: 'Untitled EP',
    type: 'ep',
    releaseOn: '2027-09-17',
    nextSingleDate: '2027-07-30',
    nextSingleSlot: 1,
    ...over,
});

describe('promoteHint', () => {
    it('explains the lead single slot with its distance from the parent', () => {
        expect(promoteHint(ep())).toEqual({ key: 'release.promote.hintLead', parent: 'Untitled EP', weeks: 7, parentType: 'ep' });
    });

    it('names the second slot and the fallback date', () => {
        expect(promoteHint(ep({ type: 'album', nextSingleDate: '2027-08-13', nextSingleSlot: 2 })).key).toBe('release.promote.hintSecond');
        expect(promoteHint(ep({ nextSingleDate: '2027-08-20', nextSingleSlot: null })).key).toBe('release.promote.hintFallback');
    });

    it('asks for a date when there is no default', () => {
        expect(promoteHint(ep({ releaseOn: null, nextSingleDate: null, nextSingleSlot: null }))).toEqual({
            key: 'release.promote.hintNone',
            parent: 'Untitled EP',
        });
    });
});
