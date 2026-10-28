import { describe, expect, it } from 'vitest';
import type { Release } from '../../../../src/main/Domain/Catalog/Release';
import type { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { ShootNotes, type PlannedRelease } from '../../../../src/main/Domain/Planning/ShootNotes';
import type { StepKey } from '../../../../src/main/Domain/Planning/Template/StepKey';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { NOW, newSong } from '../../../support/SongFixtures';
import { day, legacyPlanOf, newRelease, singleOf, stepOf } from '../../../support/ReleaseFixtures';

const planned = (release: Release, plan: Plan = legacyPlanOf(release)): PlannedRelease => ({ release, plan });

const note = (subject: PlannedRelease, key: StepKey, family: readonly PlannedRelease[], all: readonly PlannedRelease[] = []) =>
    ShootNotes.of(stepOf(subject.plan, key), subject, family, (songId: Id<'Song'>) =>
        all.filter((candidate) => candidate.release.hasSong(songId)),
    );

describe('Shoot notes (H2, H3) on plans made with the video steps', () => {
    it('H2 names the shoots of the family within 3 days: the EP and the lead single share their days by default', () => {
        const ep = planned(newRelease('Untitled EP', 'ep', '2027-09-17'));
        const lead = planned(singleOf(ep.release, 'Life’s So Fucked Up', '2027-07-30'));
        const second = planned(singleOf(ep.release, 'She Needs Help', '2027-08-20'));
        const shared = note(ep, 'photo_shoot', [lead, second])?.sharedWith ?? [];
        expect(shared.map((shoot) => [shoot.release.title(), shoot.step.key(), shoot.daysApart, shoot.done])).toEqual([
            ['Life’s So Fucked Up', 'photo_shoot', 0, false],
            ['Life’s So Fucked Up', 'video_shoot', 0, false],
        ]);
        const fromLead = note(lead, 'post_release_shoot', [ep, second])?.sharedWith ?? [];
        expect(fromLead.map((shoot) => [shoot.release.title(), shoot.step.key(), shoot.deadline.toString()])).toEqual([
            ['Untitled EP', 'video_shoot', '2027-08-13'],
        ]);
    });

    it('H2 says a done shoot of the family may already have covered this one, ignores skipped ones and those beyond 3 days', () => {
        const ep = planned(newRelease('Untitled EP', 'ep', '2027-09-17'));
        const lead = planned(singleOf(ep.release, 'Life’s So Fucked Up', '2027-07-30'));
        lead.plan.setStepStatus(stepOf(lead.plan, 'photo_shoot').id(), 'done', NOW);
        lead.plan.setStepStatus(stepOf(lead.plan, 'video_shoot').id(), 'skipped', NOW);
        expect(note(ep, 'photo_shoot', [lead])?.sharedWith.map((shoot) => [shoot.step.key(), shoot.done])).toEqual([['photo_shoot', true]]);
        lead.plan.pinStep(stepOf(lead.plan, 'photo_shoot').id(), day('2027-06-28'), day('2027-07-30'));
        expect(note(ep, 'photo_shoot', [lead])?.sharedWith.map((shoot) => shoot.daysApart)).toEqual([3]);
        lead.plan.pinStep(stepOf(lead.plan, 'photo_shoot').id(), day('2027-06-29'), day('2027-07-30'));
        expect(note(ep, 'photo_shoot', [lead])?.sharedWith).toEqual([]);
    });

    it('H2 needs an open shoot row with a deadline, and names nothing outside the family', () => {
        const ep = planned(newRelease('Untitled EP', 'ep', '2027-09-17'));
        const lead = planned(singleOf(ep.release, 'Life’s So Fucked Up', '2027-07-30'));
        expect(note(ep, 'spotify_pitch', [lead])).toBeNull();
        ep.plan.setStepStatus(stepOf(ep.plan, 'photo_shoot').id(), 'done', NOW);
        expect(note(ep, 'photo_shoot', [lead])).toBeNull();
        const undated = planned(newRelease('Untitled EP', 'ep'));
        expect(note(undated, 'photo_shoot', [lead])).toEqual({ sharedWith: [], toFilm: null });
        expect(note(lead, 'photo_shoot', [lead])?.sharedWith).toEqual([]);
    });

    it('H3 lists the songs of an EP or album video shoot that no release has filmed yet', () => {
        const [a, b, c] = [newSong('Life’s So Fucked Up'), newSong('She Needs Help'), newSong('Never Good Enough')];
        const ep = planned(newRelease('Untitled EP', 'ep', '2027-09-17'));
        for (const song of [a, b, c]) {
            ep.release.addTrack(song, NOW);
        }
        const lead = planned(singleOf(ep.release, 'Life’s So Fucked Up', '2027-07-30'));
        lead.release.addTrack(a, NOW);
        expect(note(ep, 'video_shoot', [lead], [ep, lead])?.toFilm).toEqual([a.id(), b.id(), c.id()]);
        lead.plan.setStepStatus(stepOf(lead.plan, 'video_shoot').id(), 'done', NOW);
        expect(note(ep, 'video_shoot', [lead], [ep, lead])?.toFilm).toEqual([b.id(), c.id()]);
        expect(note(lead, 'photo_shoot', [ep], [ep, lead])?.toFilm).toBeNull();
        expect(note(ep, 'photo_shoot', [lead], [ep, lead])?.toFilm).toBeNull();
    });

    it('H3 says every song is filmed, and says nothing for a single or an EP without tracks', () => {
        const song = newSong('Life’s So Fucked Up');
        const ep = planned(newRelease('Untitled EP', 'ep', '2027-09-17'));
        expect(note(ep, 'video_shoot', [])?.toFilm).toBeNull();
        ep.release.addTrack(song, NOW);
        const earlier = planned(newRelease('Burn the Map', 'single', '2027-03-05'));
        earlier.release.addTrack(song, NOW);
        earlier.plan.setStepStatus(stepOf(earlier.plan, 'video_shoot').id(), 'done', NOW);
        expect(note(ep, 'video_shoot', [], [ep, earlier])?.toFilm).toEqual([]);
        expect(note(earlier, 'video_shoot', [], [ep, earlier])).toBeNull();
        const single = planned(newRelease('Drown', 'single', '2027-05-28'));
        single.release.addTrack(song, NOW);
        expect(note(single, 'video_shoot', [], [single])?.toFilm).toBeNull();
    });
});
