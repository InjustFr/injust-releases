import { IsrcToReuseCheck } from '../../Planning/Domain/Check/IsrcToReuseCheck';
import type { Release } from '../../Catalog/Domain/Release';
import type { Contributor } from '../../Credits/Domain/Contributor';
import { CreditRole } from '../../Credits/Domain/CreditRole';
import { SongCredits, type SongCredit } from '../../Credits/Domain/SongCredits';
import type { Plan } from '../../Planning/Domain/Plan';
import { StepKey } from '../../Planning/Domain/Template/StepKey';
import type { ArtistIdentity } from '../../Preferences/Domain/ArtistIdentity';
import { Day } from '../../Shared/Domain/Day';
import { WorkStatuses } from '../../Shared/Domain/WorkStatus';
import type { Song } from '../../Studio/Domain/Song';
import type { SongLanguage } from '../../Studio/Domain/SongLanguage';
import { SongMetadata } from '../../Studio/Domain/SongMetadata';
import { CopyText, CopyTarget } from './CopyText';
import { CoverCheck } from './CoverCheck';
import { ExplicitWords } from './ExplicitWords';
import { LyricsLint } from './LyricsLint';
import { MasterCheck } from './MasterCheck';
import { SacemWork } from './SacemWork';
import type { SheetAudio, SheetFile, SheetImage } from './SheetFile';
import { SheetCheckLevel, SheetFieldState, SheetFields, type SheetCheck, type SheetField } from './SheetField';
import { TitleLint } from './TitleLint';
import { UpcCheckDigit } from './UpcCheckDigit';

export interface ReleaseSheetInput {
    readonly release: Release;
    readonly tracks: readonly Song[];
    readonly plan: Plan;
    readonly credits: ReadonlyMap<string, SongCredits>;
    readonly contributors: ReadonlyMap<string, Contributor>;
    readonly artist: ArtistIdentity;
    readonly today: Day;
    readonly zone: string;
    readonly releases: readonly Release[];
    readonly cover: SheetImage | null;
    readonly masters: ReadonlyMap<string, SheetAudio>;
    readonly lyricsFiles: ReadonlyMap<string, readonly SheetFile[]>;
}

export interface SheetTrack {
    readonly position: number;
    readonly song: Song;
    readonly fields: readonly SheetField[];
}

export interface SheetWork {
    readonly song: Song;
    readonly fields: readonly SheetField[];
}

export interface DeclaredWork {
    readonly song: Song;
    readonly on: Day;
}

export interface SheetCounts {
    readonly toFill: number;
    readonly checks: number;
    readonly worksToDeclare: number;
}

const QUIET_CHECKS: readonly string[] = ['language.locked'];

export class ReleaseSheet {
    private constructor(
        readonly release: Release,
        readonly releaseFields: readonly SheetField[],
        readonly tracks: readonly SheetTrack[],
        readonly works: readonly SheetWork[],
        readonly declared: readonly DeclaredWork[],
        readonly stepToTick: { readonly stepId: string; readonly title: string | null } | null,
    ) {}

    static of(input: ReleaseSheetInput): ReleaseSheet {
        const songs = ReleaseSheet.distinct(input.tracks);
        const durations = new Map(songs.map((song) => [song.id(), ReleaseSheet.duration(song, input.masters.get(song.id()) ?? null)]));
        const tracks = input.release.tracks().flatMap((track) => {
            const song = songs.find((candidate) => candidate.id() === track.songId);
            return song === undefined
                ? []
                : [{ position: track.position, song, fields: ReleaseSheet.trackFields(song, input, durations.get(song.id()) ?? null) }];
        });
        const pending = songs.filter((song) => song.sacemDeclaredOn() === null);
        const works = pending.map((song) => ({
            song,
            fields: SacemWork.fields({
                song,
                credits: input.credits.get(song.id()) ?? SongCredits.empty(song.id()),
                people: input.contributors,
                artist: input.artist,
                durationSeconds: durations.get(song.id()) ?? null,
                priorUse: ReleaseSheet.priorUse(song, input),
                attachments: ReleaseSheet.attachments(song, input),
            }),
        }));
        const declared = songs.flatMap((song) => {
            const on = song.sacemDeclaredOn();
            return on === null ? [] : [{ song, on }];
        });
        return new ReleaseSheet(
            input.release,
            ReleaseSheet.releaseFields(input, songs),
            tracks,
            works,
            declared,
            ReleaseSheet.stepToTick(input, songs, pending),
        );
    }

    counts(): SheetCounts {
        const fields = [
            ...this.releaseFields,
            ...this.tracks.flatMap((track) => track.fields),
            ...this.works.flatMap((work) => work.fields),
        ];
        return {
            toFill: fields.filter((field) => field.state === SheetFieldState.Missing).length,
            checks: fields
                .filter((field) => field.state !== SheetFieldState.Missing)
                .reduce((sum, field) => sum + field.checks.filter((check) => !QUIET_CHECKS.includes(check.key)).length, 0),
            worksToDeclare: this.works.length,
        };
    }

    private static distinct(songs: readonly Song[]): Song[] {
        const seen = new Set<string>();
        return songs.filter((song) => {
            if (seen.has(song.id())) {
                return false;
            }
            seen.add(song.id());
            return true;
        });
    }

    private static duration(song: Song, master: SheetAudio | null): number | null {
        const seconds = song.traits().durationSeconds ?? master?.header?.seconds ?? null;
        return seconds === null ? null : Math.round(seconds);
    }

    private static releaseFields(input: ReleaseSheetInput, songs: readonly Song[]): SheetField[] {
        const { release, artist, today } = input;
        const releaseOn = release.releaseOn();
        const locked = release.isOut(today) ? [] : [SheetFields.check('language.locked')];
        const upc = release.upc()?.toString() ?? null;
        const genres = release.genres();
        return [
            SheetFields.required('release.artist', SheetFields.text(artist.name), artist.name, { edit: { type: 'settings-artist' } }),
            SheetFields.required(
                'release.songs',
                songs.length === 0 ? null : { type: 'count', n: release.tracks().length },
                String(release.tracks().length),
                {
                    edit: { type: 'tracklist' },
                },
            ),
            SheetFields.required('release.title', { type: 'text', text: release.title() }, release.title(), {
                edit: { type: 'edit-release', field: 'title' },
                checks: TitleLint.checks(release.title()),
            }),
            SheetFields.required(
                'release.date',
                releaseOn === null ? null : { type: 'day', day: releaseOn.toString() },
                releaseOn === null ? null : CopyText.day(releaseOn),
                {
                    edit: { type: 'release-date' },
                },
            ),
            ReleaseSheet.previous(input),
            SheetFields.optional('release.label', SheetFields.text(artist.label), artist.label, { edit: { type: 'settings-artist' } }),
            SheetFields.required('release.genre', SheetFields.text(genres.primary), genres.primary, {
                edit: { type: 'genres' },
                checks: locked,
            }),
            SheetFields.optional('release.subgenre', SheetFields.text(genres.secondary), genres.secondary, { edit: { type: 'genres' } }),
            ReleaseSheet.language(songs, locked),
            SheetFields.optional('release.upc', SheetFields.text(upc), upc, {
                edit: { type: 'edit-release', field: 'upc' },
                checks: upc !== null && !UpcCheckDigit.isValid(upc) ? [SheetFields.check('upc.checkDigit')] : [],
            }),
            ReleaseSheet.cover(input.cover),
            SheetFields.required('release.ai', { type: 'boolean', value: false }, CopyText.boolean(false, CopyTarget.DistroKid)),
        ];
    }

    private static previous(input: ReleaseSheetInput): SheetField {
        const releaseOn = input.release.releaseOn();
        if (releaseOn === null) {
            return SheetFields.optional('release.previous', null, null);
        }
        const entered = Day.at(input.release.createdAt(), input.zone);
        return releaseOn.isBefore(entered)
            ? SheetFields.required('release.previous', { type: 'day', day: releaseOn.toString() }, CopyText.day(releaseOn))
            : SheetFields.required('release.previous', { type: 'boolean', value: false }, CopyText.boolean(false, CopyTarget.DistroKid));
    }

    private static language(songs: readonly Song[], locked: readonly SheetCheck[]): SheetField {
        const languages = songs.flatMap((song) => {
            const language = song.metadata().language();
            return language === null ? [] : [language];
        });
        const firstWithout = songs.find((song) => song.metadata().language() === null) ?? songs[0];
        const edit = firstWithout === undefined ? null : { type: 'release-info' as const, songId: firstWithout.id(), field: 'language' };
        const main = ReleaseSheet.mostCommon(languages);
        if (main === null) {
            return SheetFields.required('release.language', null, null, { edit });
        }
        const codes = [...new Set(languages.map((language) => language.toString()))];
        const mixed = codes.length > 1 ? [SheetFields.check('language.mixed', { languages: codes.join(', ') })] : [];
        return SheetFields.required('release.language', { type: 'language', code: main.toString() }, CopyText.language(main), {
            edit,
            checks: [...mixed, ...locked],
        });
    }

    private static mostCommon(languages: readonly SongLanguage[]): SongLanguage | null {
        let best: SongLanguage | null = null;
        let bestCount = 0;
        for (const language of languages) {
            const count = languages.filter((candidate) => candidate.equals(language)).length;
            if (count > bestCount) {
                best = language;
                bestCount = count;
            }
        }
        return best;
    }

    private static cover(cover: SheetImage | null): SheetField {
        const edit = { type: 'files-tab' as const };
        if (cover?.present !== true) {
            return SheetFields.required('release.cover', null, null, {
                edit,
                checks: [SheetFields.check('cover.missing', {}, SheetCheckLevel.File)],
            });
        }
        const header = cover.header;
        return SheetFields.required(
            'release.cover',
            { type: 'file', name: cover.name, facts: header === null ? null : CoverCheck.facts(header) },
            cover.name,
            {
                edit,
                checks: header === null ? [] : CoverCheck.checks(header),
            },
        );
    }

    private static trackFields(song: Song, input: ReleaseSheetInput, duration: number | null): SheetField[] {
        const songId = song.id();
        const metadata = song.metadata();
        const credits = input.credits.get(songId) ?? SongCredits.empty(songId);
        const people = input.contributors;
        const info = (field: string) => ({ type: 'release-info' as const, songId, field });
        const creditsEdit = { type: 'credits' as const, songId };
        const names = (list: readonly SongCredit[]): string[] =>
            list.flatMap((credit) => people.get(credit.contributorId)?.creditedName() ?? []);
        const nameList = (list: readonly SongCredit[]) => CopyText.names(names(list));
        const explicit = metadata.explicit();
        const word = explicit === true ? null : ExplicitWords.find(song.title());
        const language = metadata.language();
        const isrc = song.isrc()?.toString() ?? null;
        const preview = metadata.previewStart();
        const master = input.masters.get(songId) ?? null;
        const lyrics = song.lyrics();
        return [
            SheetFields.required('track.title', { type: 'text', text: song.title() }, song.title(), {
                edit: { type: 'song-details', songId, field: 'title' },
                checks: TitleLint.checks(song.title()),
            }),
            SheetFields.optional('track.version', SheetFields.text(metadata.versionLabel()), metadata.versionLabel(), {
                edit: info('version'),
            }),
            SheetFields.optional('track.featured', SheetFields.text(nameList(credits.featured())), nameList(credits.featured()), {
                edit: creditsEdit,
            }),
            ...ReleaseSheet.songwriters(credits, people, songId),
            ...ReleaseSheet.pro(credits, people, songId),
            SheetFields.optional('track.producer', SheetFields.text(nameList(credits.producers())), nameList(credits.producers()), {
                edit: creditsEdit,
                checks: credits.producers().length === 0 ? [SheetFields.check('apple.producer')] : [],
            }),
            ...ReleaseSheet.performers(credits, people, songId),
            SheetFields.optional(
                'track.mixing',
                SheetFields.text(nameList(credits.engineers(CreditRole.MixingEngineer))),
                nameList(credits.engineers(CreditRole.MixingEngineer)),
                {
                    edit: creditsEdit,
                },
            ),
            SheetFields.optional(
                'track.mastering',
                SheetFields.text(nameList(credits.engineers(CreditRole.MasteringEngineer))),
                nameList(credits.engineers(CreditRole.MasteringEngineer)),
                { edit: creditsEdit },
            ),
            SheetFields.required(
                'track.explicit',
                explicit === null ? null : { type: 'boolean', value: explicit },
                explicit === null ? null : CopyText.boolean(explicit, CopyTarget.DistroKid),
                {
                    edit: info('explicit'),
                    checks: [
                        ...(explicit === null ? [SheetFields.check('explicit.undecided')] : []),
                        ...(word === null ? [] : [SheetFields.check('explicit.titleWord', { word })]),
                    ],
                },
            ),
            SheetFields.required(
                'track.instrumental',
                { type: 'boolean', value: metadata.isInstrumental() },
                CopyText.boolean(metadata.isInstrumental(), CopyTarget.DistroKid),
                {
                    edit: info('instrumental'),
                },
            ),
            SheetFields.required(
                'track.language',
                language === null ? null : { type: 'language', code: language.toString() },
                language === null ? null : CopyText.language(language),
                {
                    edit: info('language'),
                },
            ),
            SheetFields.optional('track.isrc', SheetFields.text(isrc), isrc, {
                edit: { type: 'song-details', songId, field: 'isrc' },
                checks: ReleaseSheet.isrcChecks(song, input),
            }),
            SheetFields.required(
                'track.duration',
                duration === null ? null : { type: 'duration', seconds: duration },
                duration === null ? null : CopyText.duration(duration),
                {
                    edit: { type: 'song-details', songId, field: 'duration' },
                    checks: [MasterCheck.durationCheck(song.traits().durationSeconds, master?.header ?? null)].flatMap((check) =>
                        check === null ? [] : [check],
                    ),
                },
            ),
            SheetFields.optional(
                'track.preview',
                preview === null ? null : { type: 'duration', seconds: preview },
                preview === null ? null : CopyText.duration(preview),
                {
                    edit: info('preview'),
                    checks: preview === null ? [] : ReleaseSheet.previewChecks(preview, duration),
                },
            ),
            ReleaseSheet.audio(master, songId),
            SheetFields.optional(
                'track.lyrics',
                lyrics === null ? null : { type: 'lines', text: lyrics.toString() },
                lyrics?.toString() ?? null,
                {
                    edit: { type: 'lyrics', songId },
                    checks: lyrics === null ? [] : LyricsLint.checks(lyrics),
                },
            ),
        ];
    }

    private static songwriters(credits: SongCredits, people: ReadonlyMap<string, Contributor>, songId: string): SheetField[] {
        const writers = credits.songwriters();
        if (writers.length === 0) {
            return [
                SheetFields.required('track.songwriters', null, null, {
                    edit: { type: 'credits', songId },
                    checks: [SheetFields.check('songwriter.none')],
                }),
            ];
        }
        return writers.flatMap((writer) => {
            const person = people.get(writer.contributorId);
            if (person === undefined) {
                return [];
            }
            const legal = person.legalName();
            const subject = { contributorId: person.id() };
            return [
                legal === null
                    ? SheetFields.required('track.songwriters', null, null, {
                          subject,
                          edit: { type: 'contributor', contributorId: person.id() },
                          checks: [SheetFields.check('songwriter.legalName', { name: person.creditedName() })],
                      })
                    : SheetFields.required('track.songwriters', { type: 'text', text: legal }, legal, {
                          subject,
                          edit: { type: 'credits', songId },
                      }),
            ];
        });
    }

    private static pro(credits: SongCredits, people: ReadonlyMap<string, Contributor>, songId: string): SheetField[] {
        const members = credits.songwriters().flatMap((writer) => {
            const person = people.get(writer.contributorId);
            return person?.isSacemMember() === true ? [person] : [];
        });
        if (members.length === 0) {
            return [SheetFields.optional('track.pro', null, null, { edit: { type: 'credits', songId } })];
        }
        return members.map((person) => {
            const ipi = person.ipi()?.toString() ?? null;
            return SheetFields.field('track.pro', {
                value: { type: 'text', text: ipi === null ? 'SACEM' : `SACEM, ${ipi}` },
                copy: ipi,
                state: SheetFieldState.Ok,
                subject: { contributorId: person.id() },
                edit: { type: 'contributor', contributorId: person.id() },
            });
        });
    }

    private static performers(credits: SongCredits, people: ReadonlyMap<string, Contributor>, songId: string): SheetField[] {
        const edit = { type: 'credits' as const, songId };
        const rows = credits.performers().flatMap((credit) => {
            const person = people.get(credit.contributorId);
            if (person === undefined) {
                return [];
            }
            const text = credit.instrument === null ? person.creditedName() : `${person.creditedName()}, ${credit.instrument}`;
            return [
                SheetFields.optional('track.performers', { type: 'text', text }, text, { edit, subject: { contributorId: person.id() } }),
            ];
        });
        return rows.length === 0
            ? [SheetFields.optional('track.performers', null, null, { edit, checks: [SheetFields.check('apple.performer')] })]
            : rows;
    }

    private static isrcChecks(song: Song, input: ReleaseSheetInput): SheetCheck[] {
        const single = IsrcToReuseCheck.singleOut(input.release, input.releases, input.today, song.id());
        if (single === null) {
            return [];
        }
        const isrc = song.isrc();
        return isrc === null
            ? [SheetFields.check('isrc.copy', { single: single.title() })]
            : [SheetFields.check('isrc.reuse', { isrc: isrc.toString(), single: single.title() })];
    }

    private static previewChecks(preview: number, duration: number | null): SheetCheck[] {
        if (duration === null) {
            return [];
        }
        const max = SongMetadata.previewMax(duration);
        if (max === null) {
            return [SheetFields.check('preview.tooShort')];
        }
        return preview > max ? [SheetFields.check('preview.pastEnd', { time: CopyText.duration(max) })] : [];
    }

    private static audio(master: SheetAudio | null, songId: string): SheetField {
        const edit = { type: 'song-files' as const, songId };
        if (master?.present !== true) {
            return SheetFields.required('track.audio', null, null, {
                edit,
                checks: [SheetFields.check('audio.missing', {}, SheetCheckLevel.File)],
            });
        }
        const header = master.header;
        return SheetFields.required(
            'track.audio',
            { type: 'file', name: master.name, facts: header === null ? null : MasterCheck.facts(header) },
            master.name,
            {
                edit,
                checks: header === null ? [] : MasterCheck.checks(header),
            },
        );
    }

    private static priorUse(song: Song, input: ReleaseSheetInput): Day | null {
        const days = input.releases.flatMap((release) => {
            const on = release.releaseOn();
            return release.hasSong(song.id()) && on !== null && release.isOut(input.today) ? [on] : [];
        });
        return days.reduce<Day | null>((first, day) => (first === null || day.isBefore(first) ? day : first), null);
    }

    private static attachments(song: Song, input: ReleaseSheetInput): SheetFile[] {
        const master = input.masters.get(song.id());
        return [...(master?.present === true ? [master] : []), ...(input.lyricsFiles.get(song.id()) ?? []).filter((file) => file.present)];
    }

    private static stepToTick(
        input: ReleaseSheetInput,
        songs: readonly Song[],
        pending: readonly Song[],
    ): { readonly stepId: string; readonly title: string | null } | null {
        if (songs.length === 0 || pending.length > 0) {
            return null;
        }
        const step = input.plan
            .steps()
            .find((candidate) => candidate.key() === StepKey.SacemDeclared && WorkStatuses.isOpen(candidate.status()));
        return step === undefined ? null : { stepId: step.id(), title: step.title() };
    }
}
