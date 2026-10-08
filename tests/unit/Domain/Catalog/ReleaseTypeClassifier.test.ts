import { describe, expect, it } from 'vitest';
import { ReleaseTypeClassifier } from '../../../../src/main/Domain/Catalog/ReleaseTypeClassifier';

const seconds = (count: number, each: number): number[] => Array.from({ length: count }, () => each);
const minutes = (count: number, each: number): number[] => seconds(count, each * 60);

describe('ReleaseTypeClassifier (W2)', () => {
    it.each([
        ['1 track of 3 min', minutes(1, 3), 'single'],
        ['3 tracks of 9:59', seconds(3, 599), 'single'],
        ['2 tracks with one of 12 min', [180, 720], 'ep'],
        ['1 track of exactly 10 min', [600], 'ep'],
        ['5 tracks of 4 min', minutes(5, 4), 'ep'],
        ['6 tracks of 4:59', seconds(6, 299), 'ep'],
        ['5 tracks of 7 min', minutes(5, 7), 'album'],
        ['3 tracks totalling 30 min', minutes(3, 10), 'album'],
        ['7 tracks of 2 min', minutes(7, 2), 'album'],
    ])('classifies %s', (_, durations, type) => {
        expect(ReleaseTypeClassifier.acceptable(durations)).toEqual({ types: [type], durationsKnown: true });
    });

    it('compares track counts only when a duration is unknown', () => {
        expect(ReleaseTypeClassifier.acceptable([null, null, null])).toEqual({ types: ['single'], durationsKnown: false });
        expect(ReleaseTypeClassifier.acceptable([3600, null])).toEqual({ types: ['single'], durationsKnown: false });
        expect(ReleaseTypeClassifier.acceptable([null, 200, 200, 200])).toEqual({ types: ['ep'], durationsKnown: false });
        expect(ReleaseTypeClassifier.acceptable(Array.from({ length: 7 }, () => null))).toEqual({
            types: ['album'],
            durationsKnown: false,
        });
    });

    it('accepts no type for an empty tracklist', () => {
        expect(ReleaseTypeClassifier.acceptable([])).toEqual({ types: [], durationsKnown: false });
    });

    it('sums the known durations', () => {
        expect(ReleaseTypeClassifier.totalSeconds([252, null, 300])).toBe(552);
    });
});
