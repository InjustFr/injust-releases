import { describe, expect, it } from 'vitest';
import type { ContributorView, SongCreditsView } from '../../../../contract/views';
import { addSelf, draftOf, requestOf, sharesSet, viewRequest, type CreditsDraft } from './draft';

const person = (id: string, over: Partial<ContributorView> = {}): ContributorView => ({
    id,
    creditedName: id,
    legalName: null,
    isSelf: false,
    sacemMember: false,
    ipi: null,
    coad: null,
    songs: 1,
    ...over,
});

const view: SongCreditsView = {
    writers: [{ contributor: person('me'), lyrics: true, music: false, shareBp: 10000 }],
    credits: [{ contributor: person('me'), role: 'performer', instrument: 'Vocals' }],
};

const names: Record<string, string> = { vocals: 'Vocals', guitar: 'Guitar', bass: 'Bass', drumProgramming: 'Drum programming' };
const instrument = (key: string): string => names[key] ?? key;

const strip = (draft: CreditsDraft) => ({
    writers: draft.writers.map((writer) => ({
        contributorId: writer.contributorId,
        lyrics: writer.lyrics,
        music: writer.music,
        share: writer.share,
    })),
    credits: draft.credits.map((credit) => ({ contributorId: credit.contributorId, role: credit.role, instrument: credit.instrument })),
});

describe('Credits dialog draft (U8, U9)', () => {
    it('starts from the saved credits, with shares written for the field', () => {
        expect(strip(draftOf(view))).toEqual({
            writers: [{ contributorId: 'me', lyrics: true, music: false, share: '100.00' }],
            credits: [{ contributorId: 'me', role: 'performer', instrument: 'Vocals' }],
        });
        expect(sharesSet(view)).toBe(true);
        expect(sharesSet({ writers: [{ contributor: person('me'), lyrics: true, music: false, shareBp: null }], credits: [] })).toBe(false);
        expect(sharesSet({ writers: [], credits: [] })).toBe(true);
    });

    it('Credit yourself adds the ticked roles without duplicates', () => {
        const next = addSelf(draftOf(view), 'me', ['lyrics', 'music', 'producer', 'mixing', 'vocals', 'guitar'], instrument, false);
        expect(strip(next)).toEqual({
            writers: [{ contributorId: 'me', lyrics: true, music: true, share: '100.00' }],
            credits: [
                { contributorId: 'me', role: 'performer', instrument: 'Vocals' },
                { contributorId: 'me', role: 'producer', instrument: '' },
                { contributorId: 'me', role: 'mixing_engineer', instrument: '' },
                { contributorId: 'me', role: 'performer', instrument: 'Guitar' },
            ],
        });
    });

    it('never adds a lyrics writer to an instrumental', () => {
        const next = addSelf({ writers: [], credits: [] }, 'me', ['lyrics', 'music'], instrument, true);
        expect(strip(next).writers).toEqual([{ contributorId: 'me', lyrics: false, music: true, share: '' }]);
        expect(strip(addSelf({ writers: [], credits: [] }, 'me', ['lyrics'], instrument, true)).writers).toEqual([]);
    });

    it('sends the rows with a person, and an instrument only on performers', () => {
        const draft: CreditsDraft = {
            writers: [
                { key: 1, contributorId: 'me', lyrics: true, music: true, share: '' },
                { key: 2, contributorId: null, lyrics: true, music: false, share: '' },
            ],
            credits: [
                { key: 3, contributorId: 'me', role: 'producer', instrument: 'Guitar' },
                { key: 4, contributorId: 'me', role: 'performer', instrument: ' Bass ' },
            ],
        };
        expect(requestOf(draft, [10000, null])).toEqual({
            writers: [{ contributorId: 'me', lyrics: true, music: true, shareBp: 10000 }],
            credits: [
                { contributorId: 'me', role: 'producer', instrument: null },
                { contributorId: 'me', role: 'performer', instrument: 'Bass' },
            ],
        });
        expect(viewRequest(view)).toEqual({
            writers: [{ contributorId: 'me', lyrics: true, music: false, shareBp: 10000 }],
            credits: [{ contributorId: 'me', role: 'performer', instrument: 'Vocals' }],
        });
    });
});
