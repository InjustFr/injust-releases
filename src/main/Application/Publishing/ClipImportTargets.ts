import type { FileLink } from '../../Domain/Library/FileLink';
import { FileKind } from '../../Domain/Library/FileKind';
import { LinkTargetType, type LinkTarget } from '../../Domain/Library/LinkTarget';
import type { GuessSong } from '../../Domain/Publishing/ClipGuess';
import { NotFound, NotFoundSubject } from '../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../Domain/Shared/Id';
import type { CatalogIndex } from '../Catalog/CatalogIndex';
import { LinkReader } from '../Library/LinkReader';
import { ClipSources } from '../../Domain/Publishing/ClipSources';

export interface ClipImportTarget {
    readonly type: 'step' | 'song';
    readonly id: string;
}

export interface ResolvedClipTarget {
    readonly link: LinkTarget;
    readonly label: string;
    readonly songs: readonly GuessSong[];
}

export const ClipImportTargets = {
    resolve(index: CatalogIndex, target: ClipImportTarget): ResolvedClipTarget {
        if (target.type === 'song') {
            const song = index.song(target.id as Id<'Song'>);
            return {
                link: { type: LinkTargetType.Song, id: song.id() },
                label: song.title(),
                songs: [{ id: song.id(), title: song.title() }],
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
        }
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
