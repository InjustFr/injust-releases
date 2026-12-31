import type { ShootNoteView, SongRefView } from '../../../contract/views';
import { releaseRef } from '../../Catalog/Application/ReleaseRef';
import type { Release } from '../../Catalog/Domain/Release';
import { PlanViews, type StepReading } from '../../Planning/Application/PlanViews';
import type { PlanStep } from '../../Planning/Domain/PlanStep';
import { ShootNotes, type PlannedRelease } from '../../Planning/Domain/ShootNotes';
import type { Day } from '../../Shared/Domain/Day';
import type { Song } from '../../Studio/Domain/Song';
import type { CatalogIndex } from './CatalogIndex';
import type { ShootReadings } from './PublishingViews';

const songRef = (song: Song): SongRefView => ({ id: song.id(), title: song.title() });

export class ReleaseReadings implements ShootReadings {
    private readonly readingsCache = new Map<string, StepReading[]>();

    constructor(
        private readonly index: CatalogIndex,
        private readonly today: Day,
    ) {}

    readings(release: Release): StepReading[] {
        let readings = this.readingsCache.get(release.id());
        if (readings === undefined) {
            readings = PlanViews.read(this.index.planOf(release), release, {
                songs: this.index.songsOf(release),
                singles: this.index.childrenOf(release),
                today: this.today,
            });
            this.readingsCache.set(release.id(), readings);
        }
        return readings;
    }

    shootNote(step: PlanStep, release: Release): ShootNoteView | null {
        const planned = (candidate: Release): PlannedRelease => ({ release: candidate, plan: this.index.planOf(candidate) });
        const parent = this.index.parentOf(release);
        const family = parent === null ? this.index.childrenOf(release) : [parent, ...this.index.childrenOf(parent)];
        const note = ShootNotes.of(step, planned(release), family.map(planned), (songId) => this.index.releasesOf(songId).map(planned));
        if (note === null) {
            return null;
        }
        const songs = new Map(this.index.songsOf(release).map((song) => [song.id(), song]));
        return {
            sharedWith: note.sharedWith.map((shared) => ({
                release: releaseRef(shared.release, this.today),
                templateKey: shared.step.key() ?? '',
                title: shared.step.title(),
                deadline: shared.deadline.toString(),
                daysApart: shared.daysApart,
                done: shared.done,
                completedAt: shared.step.completedAt()?.toString() ?? null,
            })),
            toFilm:
                note.toFilm === null
                    ? null
                    : note.toFilm.flatMap((id) => {
                          const song = songs.get(id);
                          return song === undefined ? [] : [songRef(song)];
                      }),
        };
    }
}
