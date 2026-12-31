import { StageKey } from '../../../Studio/Domain/StageKey';
import { Gates, type Gate } from '../Gate';
import { PlanPhase } from '../PlanPhase';
import { StepKey } from './StepKey';

export interface CatalogueEntry {
    readonly key: StepKey;
    readonly phase: PlanPhase;
    readonly gate: Gate | null;
    readonly position: number;
}

const ROWS: readonly [StepKey, PlanPhase, Gate | null][] = [
    [StepKey.MixApproved, PlanPhase.Production, Gates.stage(StageKey.Mixing)],
    [StepKey.MasterDelivered, PlanPhase.Production, Gates.stage(StageKey.Mastering)],
    [StepKey.InstrumentalBounced, PlanPhase.Production, null],
    [StepKey.VisualBrief, PlanPhase.Visuals, null],
    [StepKey.PhotoShoot, PlanPhase.Visuals, null],
    [StepKey.ArtworkReady, PlanPhase.Visuals, null],
    [StepKey.LeadSingleOut, PlanPhase.Promotion, Gates.single(1)],
    [StepKey.SecondSingleOut, PlanPhase.Promotion, Gates.single(2)],
    [StepKey.MetadataReady, PlanPhase.Distribution, null],
    [StepKey.DistributionSubmitted, PlanPhase.Distribution, null],
    [StepKey.SacemDeclared, PlanPhase.Distribution, null],
    [StepKey.PressKitUpdated, PlanPhase.Pitching, null],
    [StepKey.SpotifyPitch, PlanPhase.Pitching, null],
    [StepKey.MediaOutreach, PlanPhase.Pitching, null],
    [StepKey.CuratorsContacted, PlanPhase.Pitching, null],
    [StepKey.PresaveLive, PlanPhase.Promotion, null],
    [StepKey.TeasersReady, PlanPhase.Promotion, null],
    [StepKey.CoverReveal, PlanPhase.Promotion, null],
    [StepKey.TracklistReveal, PlanPhase.Promotion, null],
    [StepKey.SnippetPosted, PlanPhase.Promotion, null],
    [StepKey.CountdownPosted, PlanPhase.Promotion, null],
    [StepKey.CanvasUploaded, PlanPhase.Release, null],
    [StepKey.ProfilesUpdated, PlanPhase.Release, null],
    [StepKey.ReleaseDayPosts, PlanPhase.Release, null],
    [StepKey.Replies48h, PlanPhase.Release, null],
    [StepKey.YoutubeChecked, PlanPhase.Release, null],
    [StepKey.VideoPosted, PlanPhase.Promotion, null],
    [StepKey.SecondWave, PlanPhase.Pitching, null],
    [StepKey.StatsReviewed, PlanPhase.Review, null],
    [StepKey.ShotListReady, PlanPhase.Visuals, null],
    [StepKey.VideoShoot, PlanPhase.Visuals, null],
    [StepKey.SpotifyClipsAdded, PlanPhase.Release, null],
    [StepKey.ReleaseWeekReady, PlanPhase.Release, null],
    [StepKey.OfficialSoundLive, PlanPhase.Release, null],
    [StepKey.LyricsSynced, PlanPhase.Release, null],
    [StepKey.PostReleaseShoot, PlanPhase.Visuals, null],
    [StepKey.SecondBatchEdited, PlanPhase.Promotion, null],
    [StepKey.PromoCheckpoint, PlanPhase.Review, null],
];

const ENTRIES: readonly CatalogueEntry[] = ROWS.map(([key, phase, gate], position) => ({ key, phase, gate, position }));
const BY_KEY: ReadonlyMap<StepKey, CatalogueEntry> = new Map(ENTRIES.map((entry) => [entry.key, entry]));

export const StepCatalogue = {
    entries(): readonly CatalogueEntry[] {
        return ENTRIES;
    },

    entry(key: StepKey): CatalogueEntry {
        const entry = BY_KEY.get(key);
        if (entry === undefined) {
            throw new RangeError(`Unknown step key: ${key}`);
        }
        return entry;
    },

    gateOf(key: StepKey | null): Gate | null {
        return key === null ? null : StepCatalogue.entry(key).gate;
    },
};
