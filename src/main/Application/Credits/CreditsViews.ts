import type { ContributorView, ContributorsView, SongCreditsView } from '../../../contract/views';
import type { Contributor } from '../../Domain/Credits/Contributor';
import type { SongCredits } from '../../Domain/Credits/SongCredits';

export const CreditsViews = {
    songCounts(credits: readonly SongCredits[]): Map<string, number> {
        const counts = new Map<string, number>();
        for (const song of credits) {
            for (const id of song.contributorIds()) {
                counts.set(id, (counts.get(id) ?? 0) + 1);
            }
        }
        return counts;
    },

    contributor(contributor: Contributor, songs: number): ContributorView {
        return {
            id: contributor.id(),
            creditedName: contributor.creditedName(),
            legalName: contributor.legalName(),
            isSelf: contributor.isSelf(),
            sacemMember: contributor.isSacemMember(),
            ipi: contributor.ipi()?.toString() ?? null,
            coad: contributor.coad()?.toString() ?? null,
            songs,
        };
    },

    list(contributors: readonly Contributor[], credits: readonly SongCredits[], created: string | null): ContributorsView {
        const counts = CreditsViews.songCounts(credits);
        const ordered = [...contributors].sort(
            (a, b) =>
                Number(b.isSelf()) - Number(a.isSelf()) || a.creditedName().localeCompare(b.creditedName(), 'en', { sensitivity: 'base' }),
        );
        return {
            contributors: ordered.map((contributor) => CreditsViews.contributor(contributor, counts.get(contributor.id()) ?? 0)),
            created,
        };
    },

    song(credits: SongCredits, people: ReadonlyMap<string, Contributor>, all: readonly SongCredits[]): SongCreditsView {
        const counts = CreditsViews.songCounts(all);
        const view = (id: string): ContributorView[] => {
            const person = people.get(id);
            return person === undefined ? [] : [CreditsViews.contributor(person, counts.get(id) ?? 0)];
        };
        return {
            writers: credits.songwriters().flatMap((writer) =>
                view(writer.contributorId).map((contributor) => ({
                    contributor,
                    lyrics: writer.lyrics,
                    music: writer.music,
                    shareBp: writer.shareBp,
                })),
            ),
            credits: credits
                .credits()
                .flatMap((credit) =>
                    view(credit.contributorId).map((contributor) => ({ contributor, role: credit.role, instrument: credit.instrument })),
                ),
        };
    },
};
