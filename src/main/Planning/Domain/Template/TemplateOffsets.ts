import { ReleaseType } from '../../../Catalog/Domain/ReleaseType';
import type { PlanTemplate, TemplateStep } from './PlanTemplate';
import { StepCatalogue } from './StepCatalogue';
import { StepKey } from './StepKey';

type Offsets = Readonly<Record<ReleaseType, number | null>>;

const offsets = (single: number | null, ep: number | null, album: number | null): Offsets => ({
    [ReleaseType.Single]: single,
    [ReleaseType.Ep]: ep,
    [ReleaseType.Album]: album,
});

const OFFSETS: Readonly<Record<StepKey, Offsets>> = {
    [StepKey.MixApproved]: offsets(-56, -70, -84),
    [StepKey.MasterDelivered]: offsets(-42, -56, -70),
    [StepKey.InstrumentalBounced]: offsets(-56, -70, -84),
    [StepKey.VisualBrief]: offsets(-49, -98, -112),
    [StepKey.PhotoShoot]: offsets(-35, -84, -98),
    [StepKey.ArtworkReady]: offsets(-42, -49, -63),
    [StepKey.LeadSingleOut]: offsets(null, -49, -63),
    [StepKey.SecondSingleOut]: offsets(null, null, -35),
    [StepKey.MetadataReady]: offsets(-37, -44, -51),
    [StepKey.DistributionSubmitted]: offsets(-35, -42, -49),
    [StepKey.SacemDeclared]: offsets(-42, -56, -70),
    [StepKey.PressKitUpdated]: offsets(-28, -35, -42),
    [StepKey.SpotifyPitch]: offsets(-28, -28, -28),
    [StepKey.MediaOutreach]: offsets(-28, -28, -35),
    [StepKey.CuratorsContacted]: offsets(-21, -21, -21),
    [StepKey.PresaveLive]: offsets(-21, -28, -28),
    [StepKey.TeasersReady]: offsets(null, null, null),
    [StepKey.CoverReveal]: offsets(-21, -28, -28),
    [StepKey.TracklistReveal]: offsets(null, -14, -14),
    [StepKey.SnippetPosted]: offsets(-7, -7, -7),
    [StepKey.CountdownPosted]: offsets(-3, -3, -3),
    [StepKey.CanvasUploaded]: offsets(-7, -7, -7),
    [StepKey.ProfilesUpdated]: offsets(0, 0, 0),
    [StepKey.ReleaseDayPosts]: offsets(0, 0, 0),
    [StepKey.Replies48h]: offsets(2, 2, 2),
    [StepKey.YoutubeChecked]: offsets(3, 3, 3),
    [StepKey.VideoPosted]: offsets(7, 7, 7),
    [StepKey.SecondWave]: offsets(7, 7, 7),
    [StepKey.StatsReviewed]: offsets(28, 28, 28),
    [StepKey.ShotListReady]: offsets(null, null, null),
    [StepKey.VideoShoot]: offsets(null, null, null),
    [StepKey.SpotifyClipsAdded]: offsets(null, null, null),
    [StepKey.ReleaseWeekReady]: offsets(-2, -2, -2),
    [StepKey.OfficialSoundLive]: offsets(0, 0, 0),
    [StepKey.LyricsSynced]: offsets(1, 1, 1),
    [StepKey.PostReleaseShoot]: offsets(null, null, null),
    [StepKey.SecondBatchEdited]: offsets(null, null, null),
    [StepKey.PromoCheckpoint]: offsets(84, 84, 84),
};

export function templateFor(type: ReleaseType): PlanTemplate {
    const steps: readonly TemplateStep[] = StepCatalogue.entries().flatMap((entry) => {
        const offsetDays = OFFSETS[entry.key][type];
        return offsetDays === null ? [] : [{ key: entry.key, phase: entry.phase, offsetDays, position: entry.position, gate: entry.gate }];
    });
    const byKey = new Map(steps.map((step) => [step.key, step]));
    return {
        type,
        steps: () => [...steps],
        step: (key) => byKey.get(key) ?? null,
    };
}
