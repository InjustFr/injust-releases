import { Release } from '../../../../src/main/Domain/Catalog/Release';
import { ReleaseGenres } from '../../../../src/main/Domain/Catalog/ReleaseGenres';
import { ReleaseTone } from '../../../../src/main/Domain/Catalog/ReleaseTone';
import type { ReleaseType } from '../../../../src/main/Domain/Catalog/ReleaseType';
import { Upc } from '../../../../src/main/Domain/Catalog/Upc';
import { Contributor, type ContributorInput } from '../../../../src/main/Domain/Credits/Contributor';
import { SongCredits, type SongCreditInput, type SongWriter } from '../../../../src/main/Domain/Credits/SongCredits';
import type { ReleaseSheetInput } from '../../../../src/main/Domain/Distribution/ReleaseSheet';
import type { SheetAudio, SheetFile, SheetImage } from '../../../../src/main/Domain/Distribution/SheetFile';
import type { SheetField } from '../../../../src/main/Domain/Distribution/SheetField';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { PlanTemplates } from '../../../../src/main/Domain/Planning/Template/PlanTemplates';
import { ArtistIdentity } from '../../../../src/main/Domain/Preferences/ArtistIdentity';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { DefaultStageTemplate } from '../../../../src/main/Domain/Studio/DefaultStageTemplate';
import { Isrc } from '../../../../src/main/Domain/Studio/Isrc';
import { Lyrics } from '../../../../src/main/Domain/Studio/Lyrics';
import { Song } from '../../../../src/main/Domain/Studio/Song';
import { SongMetadata, type SongMetadataInput } from '../../../../src/main/Domain/Studio/SongMetadata';
import { SongTraits } from '../../../../src/main/Domain/Studio/SongTraits';
import type { ReleaseSheet } from '../../../../src/main/Domain/Distribution/ReleaseSheet';

export const NOW = Instant.of('2027-01-15T09:00:00Z');
export const ZONE = 'Europe/Paris';

const ID = (prefix: string): string => `01J${prefix.padEnd(23, '0')}`;

export const ids = {
    ep: ID('EP') as Id<'Release'>,
    single: ID('SINGLE') as Id<'Release'>,
    lsfu: ID('LSFU') as Id<'Song'>,
    snh: ID('SNH') as Id<'Song'>,
    me: ID('ME') as Id<'Contributor'>,
    guest: ID('GVEST') as Id<'Contributor'>,
    mastering: ID('MASTER') as Id<'Contributor'>,
};

export function song(id: Id<'Song'>, title: string, metadata: Partial<SongMetadataInput> = {}, duration: number | null = null): Song {
    const created = Song.create(id, title, DefaultStageTemplate, NOW);
    created.characterize(SongTraits.of({ bpm: null, key: null, tuning: null, durationSeconds: duration }), NOW);
    created.annotate(
        SongMetadata.of(
            {
                versionLabel: null,
                language: null,
                explicit: null,
                instrumental: false,
                previewStartSeconds: null,
                iswc: null,
                publisher: null,
                followPhono: false,
                ...metadata,
            },
            duration,
        ),
        NOW,
    );
    return created;
}

export function release(id: Id<'Release'>, title: string, type: ReleaseType, on: string | null, songs: readonly Song[]): Release {
    const created = Release.create(id, title, type, on === null ? null : Day.of(on), ReleaseTone.Berry, NOW);
    for (const track of songs) {
        created.addTrack(track, NOW);
    }
    return created;
}

export function person(id: Id<'Contributor'>, creditedName: string, over: Partial<ContributorInput> = {}): Contributor {
    return Contributor.create(
        id,
        { creditedName, legalName: null, isSelf: false, sacemMember: false, ipi: null, coad: null, ...over },
        NOW,
    );
}

export function input(
    main: Release,
    tracks: readonly Song[],
    over: Partial<ReleaseSheetInput> & { people?: readonly Contributor[]; songCredits?: readonly SongCredits[] } = {},
): ReleaseSheetInput {
    const { people = [], songCredits = [], ...rest } = over;
    return {
        release: main,
        tracks,
        plan: Plan.generate(main.id(), PlanTemplates.for(main.type()), NOW),
        credits: new Map(songCredits.map((credits) => [credits.songId(), credits])),
        contributors: new Map(people.map((contributor) => [contributor.id(), contributor])),
        artist: ArtistIdentity.none(),
        today: Day.of('2027-01-15'),
        zone: ZONE,
        releases: [main],
        cover: null,
        masters: new Map(),
        lyricsFiles: new Map(),
        ...rest,
    };
}

export function creditsOf(
    songId: Id<'Song'>,
    people: readonly Contributor[],
    writers: readonly SongWriter[],
    credits: readonly SongCreditInput[],
    instrumental = false,
): SongCredits {
    return SongCredits.of(songId, writers, credits, { instrumental, people: new Map(people.map((entry) => [entry.id(), entry])) });
}

export interface DemoEp {
    readonly input: ReleaseSheetInput;
    readonly songs: { readonly lsfu: Song; readonly snh: Song };
}

export function demoEp(): DemoEp {
    const lsfu = song(ids.lsfu, 'Life’s So Fucked Up', { language: 'en', previewStartSeconds: 65 }, 212);
    lsfu.assignIsrc(Isrc.of('FR-X20-27-00001'), NOW);
    lsfu.writeLyrics(Lyrics.of('[Chorus]\nI keep falling x2\nlouis: down again\nUp again'), NOW);
    const snh = song(ids.snh, 'She Needs Help - Radio Edit', { language: 'fr', explicit: false, versionLabel: 'Radio Edit' });
    const ep = release(ids.ep, 'Untitled EP', 'ep', '2027-09-17', [lsfu, snh]);
    ep.tag(Upc.of('036000291453'), NOW);
    const single = release(ids.single, 'Life’s So Fucked Up', 'single', '2027-07-30', [lsfu]);
    single.attachTo(ep, NOW);
    const me = person(ids.me, 'Injust', { legalName: 'Louis Example', isSelf: true, sacemMember: true });
    const guest = person(ids.guest, 'Guest Writer', { sacemMember: true });
    const people = [me, guest];
    const masters = new Map<string, SheetAudio>([
        [
            ids.lsfu,
            {
                name: 'LSFU - Master 2.WAV',
                present: true,
                header: { format: 'mp3', sampleRate: 22050, bitDepth: null, channels: 2, seconds: 214.2 },
            },
        ],
    ]);
    const cover: SheetImage = {
        name: 'Artwork.png',
        present: true,
        header: { format: 'png', width: 2000, height: 1990, colour: 'grey' },
    };
    const lyricsFiles = new Map<string, SheetFile[]>([[ids.lsfu, [{ name: 'lsfu-lyrics.txt', present: true }]]]);
    return {
        songs: { lsfu, snh },
        input: input(ep, [lsfu, snh], {
            people,
            songCredits: [
                creditsOf(
                    ids.lsfu,
                    people,
                    [
                        { contributorId: me.id(), lyrics: true, music: true, shareBp: null },
                        { contributorId: guest.id(), lyrics: false, music: true, shareBp: null },
                    ],
                    [{ contributorId: me.id(), role: 'performer', instrument: 'Vocals' }],
                ),
            ],
            today: Day.of('2027-08-20'),
            releases: [ep, single],
            cover,
            masters,
            lyricsFiles,
        }),
    };
}

export function completeSingle(): ReleaseSheetInput {
    const track = song(
        ids.lsfu,
        'Never Good Enough',
        { language: 'en', explicit: false, previewStartSeconds: 60, iswc: 'T-034.524.680-1', publisher: null, followPhono: true },
        200,
    );
    track.assignIsrc(Isrc.of('FRX202700002'), NOW);
    track.writeLyrics(Lyrics.of('I never was enough\nAnd never will be'), NOW);
    const single = release(ids.single, 'Never Good Enough', 'single', '2027-03-05', [track]);
    single.tag(Upc.of('4006381333931'), NOW);
    single.classify(ReleaseGenres.of('Alternative', 'Rock'), NOW);
    const me = person(ids.me, 'Injust', { legalName: 'Louis Example', isSelf: true, sacemMember: true, ipi: '00123456789', coad: '12345' });
    const mastering = person(ids.mastering, 'Mastering Person', { legalName: 'Master Person' });
    const people = [me, mastering];
    return input(single, [track], {
        people,
        songCredits: [
            creditsOf(
                ids.lsfu,
                people,
                [{ contributorId: me.id(), lyrics: true, music: true, shareBp: 10000 }],
                [
                    { contributorId: me.id(), role: 'producer', instrument: null },
                    { contributorId: me.id(), role: 'performer', instrument: 'Guitar' },
                    { contributorId: me.id(), role: 'mixing_engineer', instrument: null },
                    { contributorId: mastering.id(), role: 'mastering_engineer', instrument: null },
                ],
            ),
        ],
        artist: ArtistIdentity.of('injust', 'Self-released'),
        today: Day.of('2027-04-01'),
        cover: { name: 'cover.jpg', present: true, header: { format: 'jpeg', width: 3000, height: 3000, colour: 'rgb' } },
        masters: new Map([
            [
                ids.lsfu,
                {
                    name: 'nge-master.wav',
                    present: true,
                    header: { format: 'wav', sampleRate: 48000, bitDepth: 24, channels: 2, seconds: 200.4 },
                },
            ],
        ]),
    });
}

const names: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(ids).map(([name, id]) => [id, name]));

const named = (value: unknown): unknown => (typeof value === 'string' ? (names[value] ?? value) : value);

const fieldLine = (field: SheetField): Record<string, unknown> => ({
    key: field.key,
    state: field.state,
    value: field.value,
    copy: field.copy,
    ...(field.checks.length === 0
        ? {}
        : { checks: field.checks.map((check) => ({ key: check.key, level: check.level, ...check.params })) }),
    ...(field.edit === null ? {} : { edit: Object.fromEntries(Object.entries(field.edit).map(([key, value]) => [key, named(value)])) }),
    ...(field.subject === null ? {} : { subject: named(field.subject.contributorId) }),
});

export function golden(sheet: ReleaseSheet): string {
    return `${JSON.stringify(
        {
            release: sheet.releaseFields.map(fieldLine),
            tracks: sheet.tracks.map((track) => ({
                position: track.position,
                song: track.song.title(),
                fields: track.fields.map(fieldLine),
            })),
            works: sheet.works.map((work) => ({ song: work.song.title(), fields: work.fields.map(fieldLine) })),
            declared: sheet.declared.map((entry) => ({ song: entry.song.title(), on: entry.on.toString() })),
            stepToTick: sheet.stepToTick === null ? null : { title: sheet.stepToTick.title },
            counts: sheet.counts(),
        },
        null,
        4,
    )}\n`;
}
