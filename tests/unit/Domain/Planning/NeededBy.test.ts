import { describe, expect, it } from 'vitest';
import type { Release } from '../../../../src/main/Domain/Catalog/Release';
import { NeededBy, type NeededByDay } from '../../../../src/main/Domain/Planning/NeededBy';
import type { Plan } from '../../../../src/main/Domain/Planning/Plan';
import type { Song } from '../../../../src/main/Domain/Studio/Song';
import { NOW, newSong, setStage } from '../../../support/SongFixtures';
import { TODAY, day, newRelease, planOf, singleOf, withStep } from '../../../support/ReleaseFixtures';

interface Demo {
    ep: Release;
    single: Release;
    lsfu: Song;
    help: Song;
    plans: Map<Release, Plan>;
}

function demo(): Demo {
    const lsfu = newSong('Life’s So Fucked Up');
    const help = newSong('She Needs Help');
    const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
    ep.addTrack(lsfu, NOW);
    ep.addTrack(help, NOW);
    const single = singleOf(ep, 'Life’s So Fucked Up', '2027-07-30');
    single.addTrack(lsfu, NOW);
    return { ep, single, lsfu, help, plans: new Map([ep, single].map((release) => [release, planOf(release)])) };
}

const compute = (plans: Map<Release, Plan>, today = TODAY) =>
    NeededBy.compute(
        [...plans].map(([release, plan]) => ({ release, plan })),
        today,
    );

const days = (entries: readonly NeededByDay[] | undefined) =>
    (entries ?? []).map((entry) => [entry.stage, entry.day.toString(), entry.release.title()]);

describe('NeededBy (X3, X5)', () => {
    it('gives each song the earliest gated deadline among its releases: the single’s for the lead single, the EP’s for the rest', () => {
        const { lsfu, help, plans } = demo();
        const needed = compute(plans);
        expect(days(needed.get(lsfu.id()))).toEqual([
            ['mixing', '2027-06-04', 'Life’s So Fucked Up'],
            ['mastering', '2027-06-18', 'Life’s So Fucked Up'],
        ]);
        expect(days(needed.get(help.id()))).toEqual([
            ['mixing', '2027-07-09', 'Untitled EP'],
            ['mastering', '2027-07-23', 'Untitled EP'],
        ]);
    });

    it('ignores releases that are out, so the EP’s days apply once the single is out', () => {
        const { lsfu, plans } = demo();
        expect(days(compute(plans, day('2027-07-30')).get(lsfu.id()))).toEqual([
            ['mixing', '2027-07-09', 'Untitled EP'],
            ['mastering', '2027-07-23', 'Untitled EP'],
        ]);
        expect(compute(plans, day('2027-09-17')).get(lsfu.id())).toBeUndefined();
    });

    it('ignores a skipped gated step', () => {
        const { lsfu, single, plans } = demo();
        plans.set(single, withStep(planOf(single), 'mix_approved', { status: 'skipped' }));
        expect(days(compute(plans).get(lsfu.id()))).toEqual([
            ['mastering', '2027-06-18', 'Life’s So Fucked Up'],
            ['mixing', '2027-07-09', 'Untitled EP'],
        ]);
    });

    it('counts a pinned gated step at its pinned day, even on an unscheduled release', () => {
        const { help, ep, plans } = demo();
        plans.set(ep, withStep(planOf(ep), 'master_delivered', { pinnedOn: day('2027-07-02'), moved: true }));
        expect(days(compute(plans).get(help.id()))).toEqual([
            ['mastering', '2027-07-02', 'Untitled EP'],
            ['mixing', '2027-07-09', 'Untitled EP'],
        ]);
        const album = newRelease('Someday', 'album');
        const song = newSong('Song 6');
        album.addTrack(song, NOW);
        const unpinned = new Map([[album, planOf(album)]]);
        expect(compute(unpinned).get(song.id())).toBeUndefined();
        const pinned = new Map([[album, withStep(planOf(album), 'mix_approved', { pinnedOn: day('2027-01-15'), moved: true })]]);
        expect(days(compute(pinned).get(song.id()))).toEqual([['mixing', '2027-01-15', 'Someday']]);
    });

    it('prefers the release that comes out first when two deadlines fall on the same day', () => {
        const song = newSong('Song 7');
        const early = newRelease('Early', 'single', '2027-03-05');
        const late = newRelease('Late', 'single', '2027-03-12');
        early.addTrack(song, NOW);
        late.addTrack(song, NOW);
        const plans = new Map([
            [late, withStep(planOf(late), 'mix_approved', { offsetDays: -63, moved: true })],
            [early, planOf(early)],
        ]);
        expect(days(compute(plans).get(song.id()))[0]).toEqual(['mixing', '2027-01-08', 'Early']);
    });

    it('finds the first open needed-by day and makes it overdue once its stage is still open after that day', () => {
        const { help, plans } = demo();
        const entries = compute(plans).get(help.id()) ?? [];
        const [mixing, mastering] = entries;
        if (mixing === undefined || mastering === undefined) {
            throw new Error('Expected two needed-by days');
        }
        expect(NeededBy.firstOpen(entries, help)).toBe(mixing);
        expect(NeededBy.isOverdue(mixing, help, day('2027-07-09'))).toBe(false);
        expect(NeededBy.isOverdue(mixing, help, day('2027-07-10'))).toBe(true);
        setStage(help, 'mixing', 'in_progress');
        expect(NeededBy.isOverdue(mixing, help, day('2027-07-10'))).toBe(true);
        setStage(help, 'mixing', 'done');
        expect(NeededBy.isOverdue(mixing, help, day('2027-07-10'))).toBe(false);
        expect(NeededBy.firstOpen(entries, help)).toBe(mastering);
        setStage(help, 'mastering', 'skipped');
        expect(NeededBy.firstOpen(entries, help)).toBeNull();
    });

    it('ignores a gated stage the song no longer has', () => {
        const { help, plans } = demo();
        const mastering = help.stage('mastering');
        if (mastering === null) {
            throw new Error('No mastering stage');
        }
        help.removeStage(mastering.id(), NOW);
        const entries = compute(plans).get(help.id()) ?? [];
        setStage(help, 'mixing', 'done');
        expect(NeededBy.firstOpen(entries, help)).toBeNull();
        expect(entries.every((entry) => !NeededBy.isOverdue(entry, help, day('2028-01-01')))).toBe(true);
    });
});
