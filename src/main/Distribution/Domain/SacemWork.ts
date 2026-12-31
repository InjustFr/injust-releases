import type { ArtistIdentity } from '../../Preferences/Domain/ArtistIdentity';
import type { Contributor } from '../../Credits/Domain/Contributor';
import type { SongCredits, SongWriter } from '../../Credits/Domain/SongCredits';
import type { Day } from '../../Shared/Domain/Day';
import type { Song } from '../../Studio/Domain/Song';
import { CopyText, CopyTarget } from './CopyText';
import type { SheetFile } from './SheetFile';
import { SheetFields, type SheetCheck, type SheetField } from './SheetField';

export const SACEM_ONLINE_MAX_SECONDS = 900;
export const SACEM_FILE_NAME_MAX = 19;

export interface SacemWorkInput {
    readonly song: Song;
    readonly credits: SongCredits;
    readonly people: ReadonlyMap<string, Contributor>;
    readonly artist: ArtistIdentity;
    readonly durationSeconds: number | null;
    readonly priorUse: Day | null;
    readonly attachments: readonly SheetFile[];
}

const EXTENSION = /\.([^.]+)$/u;

export const SacemWork = {
    role(writer: SongWriter): string {
        if (writer.lyrics && writer.music) {
            return 'Auteur et compositeur';
        }
        return writer.lyrics ? 'Auteur' : 'Compositeur';
    },

    genre(instrumental: boolean): string {
        return instrumental ? 'Instrumental' : 'Chanson';
    },

    status(publisher: string | null): string {
        return publisher === null ? 'Inédite' : 'Éditée';
    },

    fileNameFits(name: string): boolean {
        const extension = EXTENSION.exec(name)?.[1] ?? '';
        return Array.from(name).length <= SACEM_FILE_NAME_MAX && !/\s/u.test(name) && extension === extension.toLowerCase();
    },

    performer(artist: ArtistIdentity, featured: readonly string[]): string | null {
        if (artist.name === null) {
            return null;
        }
        return featured.length === 0 ? artist.name : `${artist.name} feat. ${featured.join(', ')}`;
    },

    fields(input: SacemWorkInput): SheetField[] {
        const { song, credits, people } = input;
        const songId = song.id();
        const metadata = song.metadata();
        const info = (field: string) => ({ type: 'release-info' as const, songId, field });
        const creditsEdit = { type: 'credits' as const, songId };
        const featured = credits.featured().flatMap((credit) => people.get(credit.contributorId)?.creditedName() ?? []);
        const performer = SacemWork.performer(input.artist, featured);
        const duration = input.durationSeconds;
        const fields: SheetField[] = [
            SheetFields.required('work.title', { type: 'text', text: song.title() }, song.title(), {
                edit: { type: 'song-details', songId, field: 'title' },
            }),
            SheetFields.optional('work.subtitle', SheetFields.text(metadata.versionLabel()), metadata.versionLabel(), {
                edit: info('version'),
            }),
            SheetFields.required(
                'work.genre',
                { type: 'text', text: SacemWork.genre(metadata.isInstrumental()) },
                SacemWork.genre(metadata.isInstrumental()),
                {
                    edit: info('instrumental'),
                },
            ),
            SheetFields.required(
                'work.status',
                { type: 'text', text: SacemWork.status(metadata.publisher()) },
                SacemWork.status(metadata.publisher()),
                {
                    edit: info('publisher'),
                },
            ),
            SheetFields.optional('work.publisher', SheetFields.text(metadata.publisher()), metadata.publisher(), {
                edit: info('publisher'),
            }),
            SheetFields.required('work.origin', { type: 'text', text: 'France' }, 'France'),
            SheetFields.required(
                'work.duration',
                duration === null ? null : { type: 'duration', seconds: duration },
                duration === null ? null : CopyText.duration(duration),
                {
                    edit: { type: 'song-details', songId, field: 'duration' },
                    checks: duration !== null && duration >= SACEM_ONLINE_MAX_SECONDS ? [SheetFields.check('sacem.tooLong')] : [],
                },
            ),
            ...SacemWork.creators(credits, people, songId),
            SheetFields.required(
                'work.followPhono',
                { type: 'boolean', value: metadata.followsPhono() },
                CopyText.boolean(metadata.followsPhono(), CopyTarget.Sacem),
                {
                    edit: info('followPhono'),
                },
            ),
            SheetFields.optional('work.performer', SheetFields.text(performer), performer, {
                edit: input.artist.name === null ? { type: 'settings-artist' } : creditsEdit,
            }),
            SheetFields.optional(
                'work.priorUse',
                input.priorUse === null ? null : { type: 'day', day: input.priorUse.toString() },
                input.priorUse === null ? null : CopyText.day(input.priorUse),
            ),
        ];
        const attachments = input.attachments.map((file) =>
            SheetFields.optional('work.attachments', { type: 'file', name: file.name, facts: null }, file.name, {
                edit: { type: 'song-files', songId },
                checks: SacemWork.fileNameFits(file.name) ? [] : [SheetFields.check('sacem.fileName', { name: file.name })],
            }),
        );
        return [
            ...fields,
            ...(attachments.length === 0
                ? [SheetFields.optional('work.attachments', null, null, { edit: { type: 'song-files', songId } })]
                : attachments),
        ];
    },

    creators(credits: SongCredits, people: ReadonlyMap<string, Contributor>, songId: string): SheetField[] {
        const writers = credits.songwriters();
        if (writers.length === 0) {
            return [
                SheetFields.required('work.creator', null, null, {
                    edit: { type: 'credits', songId },
                    checks: [SheetFields.check('songwriter.none')],
                }),
            ];
        }
        const unshared = writers.some((writer) => writer.shareBp === null);
        return writers.flatMap((writer) => {
            const person = people.get(writer.contributorId);
            if (person === undefined) {
                return [];
            }
            const subject = { contributorId: person.id() };
            const name = person.legalName() ?? person.creditedName();
            const ipi = person.ipi()?.toString() ?? null;
            const coad = person.coad()?.toString() ?? null;
            const memberChecks: SheetCheck[] =
                person.isSacemMember() && ipi === null ? [SheetFields.check('sacem.memberIds', { name: person.creditedName() })] : [];
            return [
                SheetFields.required('work.creator', { type: 'text', text: name }, name, {
                    subject,
                    edit: { type: 'contributor', contributorId: person.id() },
                    checks: memberChecks,
                }),
                SheetFields.required('work.role', { type: 'text', text: SacemWork.role(writer) }, SacemWork.role(writer), {
                    subject,
                    edit: { type: 'credits', songId },
                }),
                SheetFields.optional('work.ipi', SheetFields.text(ipi), ipi, {
                    subject,
                    edit: { type: 'contributor', contributorId: person.id() },
                }),
                SheetFields.optional('work.coad', SheetFields.text(coad), coad, {
                    subject,
                    edit: { type: 'contributor', contributorId: person.id() },
                }),
                SheetFields.required(
                    'work.share',
                    writer.shareBp === null ? null : { type: 'share', bp: writer.shareBp },
                    writer.shareBp === null ? null : CopyText.share(writer.shareBp),
                    { subject, edit: { type: 'credits', songId }, checks: unshared ? [SheetFields.check('shares.missing')] : [] },
                ),
            ];
        });
    },
};
