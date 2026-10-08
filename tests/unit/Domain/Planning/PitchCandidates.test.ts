import { describe, expect, it } from 'vitest';
import type { Release } from '../../../../src/main/Domain/Catalog/Release';
import { PitchCandidates } from '../../../../src/main/Domain/Planning/PitchCandidates';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import type { Song } from '../../../../src/main/Domain/Studio/Song';
import { NOW, newSong } from '../../../support/SongFixtures';
import { TODAY, day, newRelease, planOf, singleOf, withStep } from '../../../support/ReleaseFixtures';

const lookup =
    (releases: readonly Release[]) =>
    (songId: Id<'Song'>): readonly Release[] =>
        releases.filter((release) => release.hasSong(songId));

const titles = (ids: readonly Id<'Song'>[], songs: readonly Song[]): string[] =>
    ids.map((id) => songs.find((song) => song.id() === id)?.title() ?? id);

function demoEp(): { ep: Release; songs: Song[] } {
    const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
    const songs = ['LSFU', 'She Needs Help', 'Never Good Enough', 'Song 4', 'Song 5'].map((title) => newSong(title));
    for (const song of songs) {
        ep.addTrack(song, NOW);
    }
    return { ep, songs };
}

describe('PitchCandidates (C1)', () => {
    it('leaves out the lead single that is out by the EP pitch day (§9.4 demo story)', () => {
        const { ep, songs } = demoEp();
        const [lsfu] = songs;
        if (lsfu === undefined) {
            throw new Error('No LSFU');
        }
        const single = singleOf(ep, 'LSFU', '2027-07-30');
        single.addTrack(lsfu, NOW);
        const plan = planOf(ep);
        expect(PitchCandidates.pitchDay(ep, plan, TODAY).toString()).toBe('2027-08-20');
        expect(titles(PitchCandidates.of(ep, plan, lookup([ep, single]), TODAY), songs)).toEqual([
            'She Needs Help',
            'Never Good Enough',
            'Song 4',
            'Song 5',
        ]);
    });

    it('keeps a single that comes out after the pitch day', () => {
        const { ep, songs } = demoEp();
        const [lsfu] = songs;
        if (lsfu === undefined) {
            throw new Error('No LSFU');
        }
        const single = singleOf(ep, 'LSFU', '2027-08-27');
        single.addTrack(lsfu, NOW);
        expect(PitchCandidates.of(ep, planOf(ep), lookup([ep, single]), TODAY)).toHaveLength(5);
    });

    it('follows a moved pitch step', () => {
        const { ep, songs } = demoEp();
        const [lsfu] = songs;
        if (lsfu === undefined) {
            throw new Error('No LSFU');
        }
        const single = singleOf(ep, 'LSFU', '2027-07-30');
        single.addTrack(lsfu, NOW);
        const early = withStep(planOf(ep), 'spotify_pitch', { pinnedOn: day('2027-07-23'), moved: true });
        expect(PitchCandidates.of(ep, early, lookup([ep, single]), TODAY)).toHaveLength(5);
    });

    it('leaves out a song already out today, with or without a pitch step', () => {
        const { ep, songs } = demoEp();
        const [lsfu] = songs;
        if (lsfu === undefined) {
            throw new Error('No LSFU');
        }
        const old = newRelease('LSFU', 'single', '2026-05-15');
        old.addTrack(lsfu, NOW);
        expect(titles(PitchCandidates.of(ep, planOf(ep), lookup([ep, old]), TODAY), songs)).not.toContain('LSFU');
        const bare = Plan.empty(ep.id());
        expect(PitchCandidates.pitchDay(ep, bare, TODAY)).toEqual(TODAY);
        expect(titles(PitchCandidates.of(ep, bare, lookup([ep, old]), TODAY), songs)).toEqual([
            'She Needs Help',
            'Never Good Enough',
            'Song 4',
            'Song 5',
        ]);
    });

    it('judges from today when the pitch day has passed, and has nothing to pitch once the release is out', () => {
        const { ep } = demoEp();
        const late = withStep(planOf(ep), 'spotify_pitch', { pinnedOn: day('2026-09-25'), moved: true });
        expect(PitchCandidates.pitchDay(ep, late, TODAY)).toEqual(TODAY);
        const out = newRelease('Old EP', 'ep', '2026-09-25');
        out.addTrack(newSong('Break Me'), NOW);
        expect(PitchCandidates.of(out, planOf(out), lookup([out]), TODAY)).toEqual([]);
    });
});
