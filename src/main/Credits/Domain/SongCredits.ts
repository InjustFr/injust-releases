import { newId, type Id } from '../../Shared/Domain/Id';
import { Title } from '../../Shared/Domain/Title';
import type { Contributor } from './Contributor';
import { CreditRole } from './CreditRole';
import { DuplicateCredit } from './Exception/DuplicateCredit';
import { InstrumentMismatch } from './Exception/InstrumentMismatch';
import { LyricsOnInstrumental } from './Exception/LyricsOnInstrumental';
import { SelfFeatured } from './Exception/SelfFeatured';
import { SharesNotHundred } from './Exception/SharesNotHundred';
import { TooManyCredits } from './Exception/TooManyCredits';
import { UnknownContributor } from './Exception/UnknownContributor';
import { WriterWithoutRole } from './Exception/WriterWithoutRole';
import { SHARE_BP_TOTAL, ShareBp } from './ShareBp';

export const WRITERS_MAX = 20;
export const CREDITS_MAX = 40;
export const INSTRUMENT_MAX = 40;

export interface SongWriter {
    readonly contributorId: Id<'Contributor'>;
    readonly lyrics: boolean;
    readonly music: boolean;
    readonly shareBp: number | null;
}

export interface SongCredit {
    readonly id: Id<'SongCredit'>;
    readonly contributorId: Id<'Contributor'>;
    readonly role: CreditRole;
    readonly instrument: string | null;
}

export interface SongCreditInput {
    readonly contributorId: Id<'Contributor'>;
    readonly role: CreditRole;
    readonly instrument: string | null;
}

export interface SongCreditsState {
    songId: Id<'Song'>;
    writers: SongWriter[];
    credits: SongCredit[];
}

export interface CreditsContext {
    readonly instrumental: boolean;
    readonly people: ReadonlyMap<string, Contributor>;
}

const instrumentOf = (raw: string | null): string | null => {
    if (raw === null) {
        return null;
    }
    const instrument = Title.normalize(raw, INSTRUMENT_MAX);
    return instrument === '' ? null : instrument;
};

export class SongCredits {
    private constructor(private state: SongCreditsState) {}

    static of(
        songId: Id<'Song'>,
        writers: readonly SongWriter[],
        credits: readonly SongCreditInput[],
        context: CreditsContext,
    ): SongCredits {
        const empty = SongCredits.empty(songId);
        empty.replace(writers, credits, context);
        return empty;
    }

    static empty(songId: Id<'Song'>): SongCredits {
        return new SongCredits({ songId, writers: [], credits: [] });
    }

    static restore(state: SongCreditsState): SongCredits {
        return new SongCredits({ songId: state.songId, writers: [...state.writers], credits: [...state.credits] });
    }

    toState(): SongCreditsState {
        return { songId: this.state.songId, writers: [...this.state.writers], credits: [...this.state.credits] };
    }

    replace(writers: readonly SongWriter[], credits: readonly SongCreditInput[], context: CreditsContext): void {
        if (writers.length > WRITERS_MAX || credits.length > CREDITS_MAX) {
            throw new TooManyCredits();
        }
        const person = (id: Id<'Contributor'>): Contributor => {
            const contributor = context.people.get(id);
            if (contributor === undefined) {
                throw new UnknownContributor(id);
            }
            return contributor;
        };
        const checkedWriters = SongCredits.checkWriters(writers, context.instrumental, person);
        const checkedCredits = SongCredits.checkCredits(credits, person);
        this.state = { songId: this.state.songId, writers: checkedWriters, credits: checkedCredits };
    }

    private static checkWriters(
        writers: readonly SongWriter[],
        instrumental: boolean,
        person: (id: Id<'Contributor'>) => Contributor,
    ): SongWriter[] {
        const seen = new Set<string>();
        for (const writer of writers) {
            const name = person(writer.contributorId).creditedName();
            if (!writer.lyrics && !writer.music) {
                throw new WriterWithoutRole(name);
            }
            if (seen.has(writer.contributorId)) {
                throw new DuplicateCredit(name);
            }
            seen.add(writer.contributorId);
            if (instrumental && writer.lyrics) {
                throw new LyricsOnInstrumental(name);
            }
        }
        const shares = writers.map((writer) => writer.shareBp);
        const set = shares.filter((share): share is number => share !== null);
        if (set.length > 0) {
            const total = set.reduce((sum, share) => sum + share, 0);
            if (set.length !== shares.length || !set.every((share) => ShareBp.isValid(share)) || total !== SHARE_BP_TOTAL) {
                throw new SharesNotHundred(total / 100);
            }
        }
        return writers.map((writer) => ({ ...writer }));
    }

    private static checkCredits(credits: readonly SongCreditInput[], person: (id: Id<'Contributor'>) => Contributor): SongCredit[] {
        const seen = new Set<string>();
        return credits.map((credit) => {
            const contributor = person(credit.contributorId);
            const name = contributor.creditedName();
            const instrument = instrumentOf(credit.instrument);
            if ((credit.role === CreditRole.Performer) !== (instrument !== null)) {
                throw new InstrumentMismatch(name);
            }
            if (credit.role === CreditRole.Featured && contributor.isSelf()) {
                throw new SelfFeatured(name);
            }
            const key = `${credit.contributorId}|${credit.role}|${(instrument ?? '').toLocaleLowerCase('und')}`;
            if (seen.has(key)) {
                throw new DuplicateCredit(name);
            }
            seen.add(key);
            return { id: newId<'SongCredit'>(), contributorId: credit.contributorId, role: credit.role, instrument };
        });
    }

    songId(): Id<'Song'> {
        return this.state.songId;
    }

    isEmpty(): boolean {
        return this.state.writers.length === 0 && this.state.credits.length === 0;
    }

    songwriters(): readonly SongWriter[] {
        return this.state.writers;
    }

    lyricists(): SongWriter[] {
        return this.state.writers.filter((writer) => writer.lyrics);
    }

    composers(): SongWriter[] {
        return this.state.writers.filter((writer) => writer.music);
    }

    credits(): readonly SongCredit[] {
        return this.state.credits;
    }

    producers(): SongCredit[] {
        return this.withRole(CreditRole.Producer);
    }

    performers(): SongCredit[] {
        return this.withRole(CreditRole.Performer);
    }

    featured(): SongCredit[] {
        return this.withRole(CreditRole.Featured);
    }

    engineers(role: typeof CreditRole.MixingEngineer | typeof CreditRole.MasteringEngineer): SongCredit[] {
        return this.withRole(role);
    }

    contributorIds(): Set<Id<'Contributor'>> {
        return new Set([
            ...this.state.writers.map((writer) => writer.contributorId),
            ...this.state.credits.map((credit) => credit.contributorId),
        ]);
    }

    private withRole(role: CreditRole): SongCredit[] {
        return this.state.credits.filter((credit) => credit.role === role);
    }
}
