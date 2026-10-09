import type { ReleaseDetailView, ReleaseSheetView, SheetFieldView } from '../../../contract/views';
import type { Release } from '../../Domain/Catalog/Release';
import { ReleaseSheet, type ReleaseSheetInput } from '../../Domain/Distribution/ReleaseSheet';
import type { SheetField } from '../../Domain/Distribution/SheetField';
import type { SheetAudio, SheetFile, SheetImage } from '../../Domain/Distribution/SheetFile';
import type { Day } from '../../Domain/Shared/Day';
import type { Id } from '../../Domain/Shared/Id';
import type { Song } from '../../Domain/Studio/Song';
import { releaseRef } from '../Catalog/ReleaseRef';
import type { CatalogIndex } from '../Catalog/CatalogIndex';

export interface SheetFiles {
    readonly cover: SheetImage | null;
    readonly masters: ReadonlyMap<string, SheetAudio>;
    readonly lyricsFiles: ReadonlyMap<string, readonly SheetFile[]>;
}

const songRef = (song: Song): { id: string; title: string } => ({ id: song.id(), title: song.title() });

const fieldView = (field: SheetField): SheetFieldView => ({
    key: field.key,
    value: { ...field.value },
    copy: field.copy,
    state: field.state,
    checks: field.checks.map((check) => ({ key: check.key, level: check.level, params: { ...check.params } })),
    edit: field.edit === null ? null : { ...field.edit },
    subject: field.subject === null ? null : { ...field.subject },
});

export const ReleaseSheetViews = {
    input(index: CatalogIndex, release: Release, today: Day, files: SheetFiles): ReleaseSheetInput {
        const tracks = index.songsOf(release);
        return {
            release,
            tracks,
            plan: index.planOf(release),
            credits: new Map(tracks.map((song) => [song.id(), index.creditsOf(song.id())])),
            contributors: index.people(),
            artist: index.artist,
            today,
            zone: index.zone,
            releases: index.releases(),
            cover: files.cover,
            masters: files.masters,
            lyricsFiles: files.lyricsFiles,
        };
    },

    detailFacts(
        index: CatalogIndex,
        release: Release,
        today: Day,
        missing: ReadonlySet<Id<'FileLink'>>,
    ): Pick<ReleaseDetailView, 'sheet' | 'genres' | 'artistName'> {
        const present = (id: Id<'FileLink'> | null): boolean => id !== null && !missing.has(id);
        const masters = new Map(
            index.songsOf(release).flatMap((song) => {
                const id = song.finalMasterLinkId();
                return id === null ? [] : [[song.id(), { name: '', present: present(id), header: null }] as const];
            }),
        );
        const cover = release.coverLinkId();
        const sheet = ReleaseSheet.of(
            ReleaseSheetViews.input(index, release, today, {
                cover: cover === null ? null : { name: '', present: present(cover), header: null },
                masters,
                lyricsFiles: new Map(),
            }),
        );
        const genres = release.genres();
        return {
            sheet: sheet.counts(),
            genres: { primary: genres.primary, secondary: genres.secondary },
            artistName: index.artist.name,
        };
    },

    view(sheet: ReleaseSheet, today: Day): ReleaseSheetView {
        return {
            release: releaseRef(sheet.release, today),
            distrokid: {
                fields: sheet.releaseFields.map(fieldView),
                tracks: sheet.tracks.map((track) => ({
                    position: track.position,
                    song: songRef(track.song),
                    fields: track.fields.map(fieldView),
                })),
            },
            sacem: {
                works: sheet.works.map((work) => ({ song: songRef(work.song), fields: work.fields.map(fieldView) })),
                declared: sheet.declared.map((declared) => ({
                    song: songRef(declared.song),
                    on: declared.on.toString(),
                    iswc: declared.song.metadata().iswc()?.display() ?? null,
                })),
                stepToTick: sheet.stepToTick === null ? null : { ...sheet.stepToTick },
            },
            counts: sheet.counts(),
        };
    },
};
