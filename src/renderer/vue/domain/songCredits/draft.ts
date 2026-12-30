import type { CreditRole, SongCreditsView } from '../../../../contract/views';
import { formatShare } from './shares';

export interface WriterDraft {
    key: number;
    contributorId: string | null;
    lyrics: boolean;
    music: boolean;
    share: string;
}

export interface CreditDraft {
    key: number;
    contributorId: string | null;
    role: CreditRole;
    instrument: string;
}

export interface CreditsDraft {
    writers: WriterDraft[];
    credits: CreditDraft[];
}

let nextKey = 1;
export const draftKey = (): number => nextKey++;

export function draftOf(view: SongCreditsView): CreditsDraft {
    return {
        writers: view.writers.map((writer) => ({
            key: draftKey(),
            contributorId: writer.contributor.id,
            lyrics: writer.lyrics,
            music: writer.music,
            share: writer.shareBp === null ? '' : formatShare(writer.shareBp),
        })),
        credits: view.credits.map((credit) => ({
            key: draftKey(),
            contributorId: credit.contributor.id,
            role: credit.role,
            instrument: credit.instrument ?? '',
        })),
    };
}

export const sharesSet = (view: SongCreditsView): boolean =>
    view.writers.length === 0 || view.writers.some((writer) => writer.shareBp !== null);

export const SELF_ROLES = ['lyrics', 'music', 'producer', 'mixing', 'vocals', 'guitar', 'bass', 'drumProgramming'] as const;
export type SelfRole = (typeof SELF_ROLES)[number];

export const SELF_INSTRUMENTS: Readonly<Partial<Record<SelfRole, string>>> = {
    vocals: 'vocals',
    guitar: 'guitar',
    bass: 'bass',
    drumProgramming: 'drumProgramming',
};

const same = (a: string, b: string): boolean => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

export function addSelf(
    draft: CreditsDraft,
    selfId: string,
    roles: readonly SelfRole[],
    instrumentName: (key: string) => string,
    instrumental: boolean,
): CreditsDraft {
    const writers = draft.writers.map((writer) => ({ ...writer }));
    const credits = draft.credits.map((credit) => ({ ...credit }));
    const lyrics = roles.includes('lyrics') && !instrumental;
    const music = roles.includes('music');
    if (lyrics || music) {
        const mine = writers.find((writer) => writer.contributorId === selfId);
        if (mine === undefined) {
            writers.push({ key: draftKey(), contributorId: selfId, lyrics, music, share: '' });
        } else {
            mine.lyrics = mine.lyrics || lyrics;
            mine.music = mine.music || music;
        }
    }
    const wanted = roles.flatMap((role): { role: CreditRole; instrument: string }[] => {
        if (role === 'producer') {
            return [{ role: 'producer', instrument: '' }];
        }
        if (role === 'mixing') {
            return [{ role: 'mixing_engineer', instrument: '' }];
        }
        const instrument = SELF_INSTRUMENTS[role];
        return instrument === undefined ? [] : [{ role: 'performer', instrument: instrumentName(instrument) }];
    });
    for (const credit of wanted) {
        const known = credits.some(
            (existing) =>
                existing.contributorId === selfId && existing.role === credit.role && same(existing.instrument, credit.instrument),
        );
        if (!known) {
            credits.push({ key: draftKey(), contributorId: selfId, ...credit });
        }
    }
    return { writers, credits };
}

export interface CreditsRequest {
    writers: { contributorId: string; lyrics: boolean; music: boolean; shareBp: number | null }[];
    credits: { contributorId: string; role: CreditRole; instrument: string | null }[];
}

export function requestOf(draft: CreditsDraft, shares: readonly (number | null)[]): CreditsRequest {
    const writers = draft.writers.flatMap((writer, index) =>
        writer.contributorId === null
            ? []
            : [{ contributorId: writer.contributorId, lyrics: writer.lyrics, music: writer.music, shareBp: shares[index] ?? null }],
    );
    const credits = draft.credits.flatMap((credit) =>
        credit.contributorId === null
            ? []
            : [
                  {
                      contributorId: credit.contributorId,
                      role: credit.role,
                      instrument: credit.role === 'performer' && credit.instrument.trim() !== '' ? credit.instrument.trim() : null,
                  },
              ],
    );
    return { writers, credits };
}

export function viewRequest(view: SongCreditsView): CreditsRequest {
    return {
        writers: view.writers.map((writer) => ({
            contributorId: writer.contributor.id,
            lyrics: writer.lyrics,
            music: writer.music,
            shareBp: writer.shareBp,
        })),
        credits: view.credits.map((credit) => ({ contributorId: credit.contributor.id, role: credit.role, instrument: credit.instrument })),
    };
}
