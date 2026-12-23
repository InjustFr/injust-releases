import type { FileLink } from '../../Domain/Library/FileLink';
import { FileKind } from '../../Domain/Library/FileKind';
import { LinkTargetType, type LinkTarget } from '../../Domain/Library/LinkTarget';
import type { GuessSong } from '../../Domain/Publishing/ClipGuess';
import { NotFound, NotFoundSubject } from '../../Domain/Shared/Exception/NotFound';
import { newId, type Id } from '../../Domain/Shared/Id';
import { Day } from '../../Domain/Shared/Day';
import type { Instant } from '../../Domain/Shared/Instant';
import { Shoot } from '../../Domain/Publishing/Shoot';
import type { CatalogIndex } from '../Catalog/CatalogIndex';
import { LinkReader } from '../Library/LinkReader';
import { ClipSources } from '../../Domain/Publishing/ClipSources';

export type ClipImportTarget =
    | { readonly type: 'step' | 'song' | 'shoot'; readonly id: string }
    | { readonly type: 'day'; readonly id: string; readonly seriesId: Id<'Series'> | null };

export interface ResolvedClipTarget {
    readonly link: LinkTarget;
    readonly label: string;
    readonly songs: readonly GuessSong[];
    readonly created: Shoot | null;
}

export const ClipImportTargets = {
    resolve(index: CatalogIndex, target: ClipImportTarget, today: Day, now: Instant): ResolvedClipTarget {
        if (target.type === 'day') {
            const day = Day.of(target.id);
            const seriesId = target.seriesId === null ? null : index.oneSeries(target.seriesId).id();
            const shoot = index.shoots().find((candidate) => candidate.day().equals(day) && candidate.seriesId() === seriesId);
            if (shoot !== undefined) {
                return ClipImportTargets.resolve(index, { type: 'shoot', id: shoot.id() }, today, now);
            }
            const created = Shoot.on(newId<'Shoot'>(), day, seriesId, today, now);
            return { link: { type: LinkTargetType.Shoot, id: created.id() }, label: day.toString(), songs: [], created };
        }
        if (target.type === 'song') {
            const song = index.song(target.id as Id<'Song'>);
            return {
                link: { type: LinkTargetType.Song, id: song.id() },
                label: song.title(),
                songs: [{ id: song.id(), title: song.title() }],
                created: null,
            };
        }
        if (target.type === 'shoot') {
            const shoot = index.shoot(target.id as Id<'Shoot'>);
            return {
                link: { type: LinkTargetType.Shoot, id: shoot.id() },
                label: shoot.day().toString(),
                songs: ClipImportTargets.shootSongs(index, shoot.id()),
                created: null,
            };
        }
        for (const release of index.releases()) {
            const step = index
                .planOf(release)
                .steps()
                .find((candidate) => candidate.id() === target.id);
            if (step !== undefined) {
                return {
                    link: { type: LinkTargetType.PlanStep, id: step.id() },
                    label: release.title(),
                    songs: index.songsOf(release).map((song) => ({ id: song.id(), title: song.title() })),
                    created: null,
                };
            }
        }
        throw new NotFound(NotFoundSubject.Step, target.id);
    },

    labelOf(index: CatalogIndex, link: FileLink): string {
        const target = link.target();
        switch (target.type) {
            case LinkTargetType.PlanStep:
                return (
                    index
                        .releases()
                        .find((release) =>
                            index
                                .planOf(release)
                                .steps()
                                .some((step) => step.id() === target.id),
                        )
                        ?.title() ?? ''
                );
            case LinkTargetType.Song:
                return index.findSong(target.id as Id<'Song'>)?.title() ?? '';
            case LinkTargetType.Stage:
                return (
                    index
                        .songs()
                        .find((song) => song.stages().some((stage) => stage.id() === target.id))
                        ?.title() ?? ''
                );
            case LinkTargetType.Release:
                return index.release(target.id as Id<'Release'>).title();
            case LinkTargetType.Shoot:
                return index
                    .shoot(target.id as Id<'Shoot'>)
                    .day()
                    .toString();
        }
    },

    inLibraryAs(index: CatalogIndex, link: FileLink): { target: string; shoot: string | null } {
        const target = link.target();
        return {
            target: ClipImportTargets.labelOf(index, link),
            shoot:
                target.type === LinkTargetType.Shoot
                    ? index
                          .shoot(target.id as Id<'Shoot'>)
                          .day()
                          .toString()
                    : null,
        };
    },

    shootSongs(index: CatalogIndex, shootId: Id<'Shoot'>): GuessSong[] {
        const ids = new Set(
            index
                .posts()
                .filter((post) => post.shootId() === shootId)
                .flatMap((post) => post.songId() ?? []),
        );
        return [...ids].flatMap((id) => {
            const song = index.findSong(id);
            return song === null ? [] : [{ id: song.id(), title: song.title() }];
        });
    },

    clipsByPath(index: CatalogIndex): Map<string, FileLink> {
        const roots = index.rootMap();
        return new Map(
            index
                .linksAmong(index.clipFacts().map((clip) => clip.linkId))
                .filter((link) => ClipSources.isVideo(link))
                .map((link) => [LinkReader.pathOf(link, roots), link]),
        );
    },

    folderLink(index: CatalogIndex, target: LinkTarget, folder: string): FileLink | null {
        const roots = index.rootMap();
        return index.linksOf(target).find((link) => link.kind() === FileKind.Folder && LinkReader.pathOf(link, roots) === folder) ?? null;
    },
};
