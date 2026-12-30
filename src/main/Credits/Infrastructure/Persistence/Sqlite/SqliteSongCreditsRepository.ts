import { CREDIT_ROLES } from '../../../Domain/CreditRole';
import { SongCredits, type SongCredit, type SongWriter } from '../../../Domain/SongCredits';
import type { SongCreditsRepository } from '../../../Domain/SongCreditsRepository';
import type { Id } from '../../../../Shared/Domain/Id';
import type { SongCreditRow, SongWriterRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const WRITER_SELECT = 'SELECT song_id, contributor_id, lyrics, music, share_bp, position FROM song_writers';
const CREDIT_SELECT = 'SELECT id, song_id, contributor_id, role, instrument, position FROM song_credits';

const writerOf = (row: SongWriterRow): SongWriter => ({
    contributorId: row.contributor_id as Id<'Contributor'>,
    lyrics: row.lyrics === 1,
    music: row.music === 1,
    shareBp: row.share_bp,
});

const creditOf = (row: SongCreditRow): SongCredit => ({
    id: row.id as Id<'SongCredit'>,
    contributorId: row.contributor_id as Id<'Contributor'>,
    role: RowValues.oneOf(row.role, CREDIT_ROLES, 'credit role'),
    instrument: row.instrument,
});

export class SqliteSongCreditsRepository implements SongCreditsRepository {
    constructor(private readonly database: SqliteDatabase) {}

    of(songId: Id<'Song'>): SongCredits {
        return SongCredits.restore({
            songId,
            writers: this.database
                .all<SongWriterRow>(`${WRITER_SELECT} WHERE song_id = :song ORDER BY position`, { song: songId })
                .map(writerOf),
            credits: this.database
                .all<SongCreditRow>(`${CREDIT_SELECT} WHERE song_id = :song ORDER BY position, id`, { song: songId })
                .map(creditOf),
        });
    }

    save(credits: SongCredits): void {
        const state = credits.toState();
        this.database.run('DELETE FROM song_writers WHERE song_id = :song', { song: state.songId });
        this.database.run('DELETE FROM song_credits WHERE song_id = :song', { song: state.songId });
        state.writers.forEach((writer, position) => {
            this.database.run(
                `INSERT INTO song_writers (song_id, contributor_id, lyrics, music, share_bp, position)
                    VALUES (:song, :contributor, :lyrics, :music, :share, :position)`,
                {
                    song: state.songId,
                    contributor: writer.contributorId,
                    lyrics: writer.lyrics ? 1 : 0,
                    music: writer.music ? 1 : 0,
                    share: writer.shareBp,
                    position,
                },
            );
        });
        state.credits.forEach((credit, position) => {
            this.database.run(
                `INSERT INTO song_credits (id, song_id, contributor_id, role, instrument, position)
                    VALUES (:id, :song, :contributor, :role, :instrument, :position)`,
                {
                    id: credit.id,
                    song: state.songId,
                    contributor: credit.contributorId,
                    role: credit.role,
                    instrument: credit.instrument,
                    position,
                },
            );
        });
    }

    all(): SongCredits[] {
        const writers = new Map<string, SongWriter[]>();
        for (const row of this.database.all<SongWriterRow>(`${WRITER_SELECT} ORDER BY song_id, position`)) {
            writers.set(row.song_id, [...(writers.get(row.song_id) ?? []), writerOf(row)]);
        }
        const credits = new Map<string, SongCredit[]>();
        for (const row of this.database.all<SongCreditRow>(`${CREDIT_SELECT} ORDER BY song_id, position, id`)) {
            credits.set(row.song_id, [...(credits.get(row.song_id) ?? []), creditOf(row)]);
        }
        return [...new Set([...writers.keys(), ...credits.keys()])].sort().map((songId) =>
            SongCredits.restore({
                songId: songId as Id<'Song'>,
                writers: writers.get(songId) ?? [],
                credits: credits.get(songId) ?? [],
            }),
        );
    }
}
