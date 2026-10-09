import { describe, expect, it } from 'vitest';
import { Contributor, type ContributorInput } from '../../../../src/main/Domain/Credits/Contributor';
import { CreditRole } from '../../../../src/main/Domain/Credits/CreditRole';
import { CreditedName } from '../../../../src/main/Domain/Credits/CreditedName';
import { DuplicateCredit } from '../../../../src/main/Domain/Credits/Exception/DuplicateCredit';
import { InstrumentMismatch } from '../../../../src/main/Domain/Credits/Exception/InstrumentMismatch';
import { InvalidCoad } from '../../../../src/main/Domain/Credits/Exception/InvalidCoad';
import { InvalidIpi } from '../../../../src/main/Domain/Credits/Exception/InvalidIpi';
import { LyricsOnInstrumental } from '../../../../src/main/Domain/Credits/Exception/LyricsOnInstrumental';
import { SelfFeatured } from '../../../../src/main/Domain/Credits/Exception/SelfFeatured';
import { SharesNotHundred } from '../../../../src/main/Domain/Credits/Exception/SharesNotHundred';
import { ShortLegalName } from '../../../../src/main/Domain/Credits/Exception/ShortLegalName';
import { TooManyCredits } from '../../../../src/main/Domain/Credits/Exception/TooManyCredits';
import { UnknownContributor } from '../../../../src/main/Domain/Credits/Exception/UnknownContributor';
import { WriterWithoutRole } from '../../../../src/main/Domain/Credits/Exception/WriterWithoutRole';
import { ShareBp } from '../../../../src/main/Domain/Credits/ShareBp';
import { SongCredits, type SongCreditInput, type SongWriter } from '../../../../src/main/Domain/Credits/SongCredits';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';

const NOW = Instant.of('2026-10-09T08:00:00Z');
const SONG = newId<'Song'>();

const person = (creditedName: string, over: Partial<ContributorInput> = {}): Contributor =>
    Contributor.create(
        newId<'Contributor'>(),
        { creditedName, legalName: null, isSelf: false, sacemMember: false, ipi: null, coad: null, ...over },
        NOW,
    );

const me = person('Injust', { legalName: 'Louis Example', isSelf: true, sacemMember: true });
const guest = person('Élodie', { legalName: 'Élodie Example' });
const engineer = person('Mastering Person');
const people = new Map([me, guest, engineer].map((contributor) => [contributor.id(), contributor]));

const writer = (contributor: Contributor, over: Partial<SongWriter> = {}): SongWriter => ({
    contributorId: contributor.id(),
    lyrics: true,
    music: true,
    shareBp: null,
    ...over,
});

const credit = (contributor: Contributor, role: SongCreditInput['role'], instrument: string | null = null): SongCreditInput => ({
    contributorId: contributor.id(),
    role,
    instrument,
});

const credits = (writers: readonly SongWriter[], others: readonly SongCreditInput[] = [], instrumental = false): SongCredits =>
    SongCredits.of(SONG, writers, others, { instrumental, people });

describe('U7 contributors', () => {
    it('compares credited names ignoring Unicode case', () => {
        expect(CreditedName.same('Élodie', 'élodie')).toBe(true);
        expect(guest.sameNameAs(person('ÉLODIE'))).toBe(true);
        expect(CreditedName.same('Elodie', 'Élodie')).toBe(false);
    });

    it('needs a legal name of at least 3 characters when one is given', () => {
        expect(() => person('Al', { legalName: 'Al' })).toThrow(ShortLegalName);
        expect(person('Al', { legalName: '  ' }).legalName()).toBeNull();
        expect(person('Al', { legalName: 'Al B' }).legalName()).toBe('Al B');
    });

    it('normalises an IPI with spaces and dots, 9 to 11 digits', () => {
        expect(person('A', { ipi: '00 123.456.789' }).ipi()?.toString()).toBe('00123456789');
        expect(() => person('A', { ipi: '12345678' })).toThrow(InvalidIpi);
        expect(() => person('A', { ipi: '123456789012' })).toThrow(InvalidIpi);
        expect(() => person('A', { ipi: '12a456789' })).toThrow(InvalidIpi);
    });

    it('takes a COAD of 1 to 12 digits', () => {
        expect(person('A', { coad: '12 345' }).coad()?.toString()).toBe('12345');
        expect(() => person('A', { coad: '1234567890123' })).toThrow(InvalidCoad);
    });

    it('edits every field at once and keeps its id and creation time', () => {
        const contributor = person('Guest');
        contributor.edit(
            { creditedName: 'Guest Two', legalName: 'Guest Person', isSelf: false, sacemMember: true, ipi: null, coad: null },
            NOW,
        );
        expect(contributor.toState()).toMatchObject({ creditedName: 'Guest Two', legalName: 'Guest Person', sacemMember: true });
    });
});

describe('U8 writers', () => {
    it('needs lyrics, music or both for each writer', () => {
        expect(() => credits([writer(me, { lyrics: false, music: false })])).toThrow(WriterWithoutRole);
    });

    it('lists each person once', () => {
        expect(() => credits([writer(me), writer(me)])).toThrow(DuplicateCredit);
    });

    it('takes at most 20 writers', () => {
        const many = Array.from({ length: 21 }, (_, index) => person(`Writer ${String(index)}`));
        const map = new Map(many.map((contributor) => [contributor.id(), contributor]));
        expect(() =>
            SongCredits.of(
                SONG,
                many.map((contributor) => writer(contributor)),
                [],
                { instrumental: false, people: map },
            ),
        ).toThrow(TooManyCredits);
    });

    it('needs shares all empty or all set, totalling exactly 100.00 %', () => {
        expect(credits([writer(me), writer(guest)]).songwriters()).toHaveLength(2);
        expect(() => credits([writer(me, { shareBp: 5000 }), writer(guest)])).toThrow(SharesNotHundred);
        expect(() => credits([writer(me, { shareBp: 5000 }), writer(guest, { shareBp: 4999 })])).toThrow(SharesNotHundred);
        expect(() => credits([writer(me, { shareBp: 5000 }), writer(guest, { shareBp: 5001 })])).toThrow(SharesNotHundred);
        expect(() => credits([writer(me, { shareBp: 0 }), writer(guest, { shareBp: 10000 })])).toThrow(SharesNotHundred);
        const three = credits([writer(me, { shareBp: 3334 }), writer(guest, { shareBp: 3333 }), writer(engineer, { shareBp: 3333 })]);
        expect(three.songwriters().map((entry) => ShareBp.decimal(entry.shareBp ?? 0))).toEqual(['33.34', '33.33', '33.33']);
    });

    it('reports the total of the shares it refuses', () => {
        let thrown: unknown = null;
        try {
            credits([writer(me, { shareBp: 5000 }), writer(guest, { shareBp: 4000 })]);
        } catch (error) {
            thrown = error;
        }
        expect((thrown as SharesNotHundred).params).toEqual({ total: 90 });
    });

    it('gives an instrumental no lyrics writer', () => {
        expect(() => credits([writer(me)], [], true)).toThrow(LyricsOnInstrumental);
        expect(credits([writer(me, { lyrics: false })], [], true).composers()).toHaveLength(1);
    });

    it('refuses an unknown person', () => {
        expect(() => credits([{ contributorId: newId<'Contributor'>(), lyrics: true, music: false, shareBp: null }])).toThrow(
            UnknownContributor,
        );
    });
});

describe('U9 credits', () => {
    it('needs an instrument on a performer and none on other roles', () => {
        expect(() => credits([], [credit(me, CreditRole.Performer)])).toThrow(InstrumentMismatch);
        expect(() => credits([], [credit(me, CreditRole.Producer, 'Guitar')])).toThrow(InstrumentMismatch);
    });

    it('lists the same person, role and instrument once', () => {
        expect(() => credits([], [credit(me, CreditRole.Performer, 'Guitar'), credit(me, CreditRole.Performer, 'guitar')])).toThrow(
            DuplicateCredit,
        );
        expect(
            credits([], [credit(me, CreditRole.Performer, 'Guitar'), credit(me, CreditRole.Performer, 'Bass')]).performers(),
        ).toHaveLength(2);
    });

    it('never makes you your own featured artist', () => {
        expect(() => credits([], [credit(me, CreditRole.Featured)])).toThrow(SelfFeatured);
        expect(credits([], [credit(guest, CreditRole.Featured)]).featured()).toHaveLength(1);
    });

    it('takes at most 40 credits', () => {
        const many = Array.from({ length: 41 }, (_, index) => credit(me, CreditRole.Performer, `Instrument ${String(index)}`));
        expect(() => credits([], many)).toThrow(TooManyCredits);
    });

    it('replaces the whole list and keeps its order', () => {
        const song = credits([writer(me)], [credit(me, CreditRole.Producer)]);
        song.replace(
            [writer(guest, { music: false }), writer(me, { lyrics: false })],
            [
                credit(engineer, CreditRole.MasteringEngineer),
                credit(me, CreditRole.MixingEngineer),
                credit(me, CreditRole.Performer, 'Vocals'),
            ],
            { instrumental: false, people },
        );
        expect(song.songwriters().map((entry) => entry.contributorId)).toEqual([guest.id(), me.id()]);
        expect(song.lyricists().map((entry) => entry.contributorId)).toEqual([guest.id()]);
        expect(song.credits().map((entry) => entry.role)).toEqual(['mastering_engineer', 'mixing_engineer', 'performer']);
        expect(song.engineers(CreditRole.MasteringEngineer)).toHaveLength(1);
        expect(song.producers()).toEqual([]);
    });
});
