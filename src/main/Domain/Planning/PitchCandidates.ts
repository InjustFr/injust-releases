import type { Release } from '../Catalog/Release';
import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { Plan } from './Plan';
import { StepKey } from './Template/StepKey';

export type ReleasesOfSong = (songId: Id<'Song'>) => readonly Release[];

export const PitchCandidates = {
    pitchDay(release: Release, plan: Plan, today: Day): Day {
        const step = plan.step(StepKey.SpotifyPitch);
        const deadline = step === null ? null : plan.deadlineOf(step, release.releaseOn());
        return deadline === null || deadline.isBefore(today) ? today : deadline;
    },

    of(release: Release, plan: Plan, releasesOf: ReleasesOfSong, today: Day): Id<'Song'>[] {
        if (release.isOut(today)) {
            return [];
        }
        const pitchDay = PitchCandidates.pitchDay(release, plan, today);
        return release
            .songIds()
            .filter((songId) => !releasesOf(songId).some((other) => other.id() !== release.id() && other.isOut(pitchDay)));
    },
};
