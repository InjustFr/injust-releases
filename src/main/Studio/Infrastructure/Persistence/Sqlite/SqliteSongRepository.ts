import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import { Isrc } from '../../../Domain/Isrc';
import { Iswc } from '../../../Domain/Iswc';
import { Lyrics } from '../../../Domain/Lyrics';
import { MusicalKey } from '../../../Domain/MusicalKey';
import { Song, type SongData } from '../../../Domain/Song';
import type { SongRepository } from '../../../Domain/SongRepository';
import { SongLanguage } from '../../../Domain/SongLanguage';
import { SONG_CLOSENESSES } from '../../../Domain/SongCloseness';
import { SONG_TAKES } from '../../../Domain/SongTake';
import { SongMetadata } from '../../../Domain/SongMetadata';
import { SongTraits } from '../../../Domain/SongTraits';
import type { StageData } from '../../../Domain/Stage';
import { isStageKey, type StageKey } from '../../../Domain/StageKey';
import type { SongRow, StageRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';
import type { SqliteDatabase, SqlParams } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const SONG_SELECT = `SELECT id, title, bpm, musical_key, tuning, duration_seconds, isrc, notes, final_master_link_id, shelved_at, created_at, updated_at,
    version_label, language, explicit, instrumental, lyrics, preview_start_seconds, iswc, publisher, sacem_follow_phono, sacem_declared_on, take, closeness FROM songs`;
const STAGE_SELECT = 'SELECT id, song_id, template_key, title, position, status, notes, started_at, completed_at FROM stages';

function stageKey(raw: string): StageKey {
    if (!isStageKey(raw)) {
        throw new Error(`Unknown stage key in the database: ${raw}`);
    }
    return raw;
}

function stageData(row: StageRow): StageData {
    return {
        id: row.id as Id<'Stage'>,
        key: row.template_key === null ? null : stageKey(row.template_key),
        title: row.title,
        position: row.position,
        status: RowValues.workStatus(row.status),
        notes: row.notes,
        startedAt: RowValues.instantOrNull(row.started_at),
        completedAt: RowValues.instantOrNull(row.completed_at),
    };
}

function songOf(row: SongRow, stages: readonly StageRow[]): Song {
    return Song.restore({
        id: row.id as Id<'Song'>,
        title: row.title,
        traits: SongTraits.of({
            bpm: row.bpm,
            key: row.musical_key === null ? null : MusicalKey.of(row.musical_key),
            tuning: row.tuning,
            durationSeconds: row.duration_seconds,
        }),
        isrc: row.isrc === null ? null : Isrc.of(row.isrc),
        notes: row.notes,
        take: row.take === null ? null : RowValues.oneOf(row.take, SONG_TAKES, 'take'),
        closeness: row.closeness === null ? null : RowValues.oneOf(row.closeness, SONG_CLOSENESSES, 'closeness'),
        finalMasterLinkId: row.final_master_link_id as Id<'FileLink'> | null,
        metadata: SongMetadata.restore({
            versionLabel: row.version_label,
            language: row.language === null ? null : SongLanguage.of(row.language),
            explicit: row.explicit === null ? null : row.explicit === 1,
            instrumental: row.instrumental === 1,
            previewStart: row.preview_start_seconds,
            iswc: row.iswc === null ? null : Iswc.of(row.iswc),
            publisher: row.publisher,
            followPhono: row.sacem_follow_phono === 1,
        }),
        lyrics: Lyrics.of(row.lyrics),
        sacemDeclaredOn: RowValues.dayOrNull(row.sacem_declared_on),
        shelvedAt: RowValues.instantOrNull(row.shelved_at),
        createdAt: Instant.of(row.created_at),
        updatedAt: Instant.of(row.updated_at),
        stages: stages.map(stageData),
    });
}

function songParams(song: SongData): SqlParams {
    return {
        id: song.id,
        title: song.title,
        bpm: song.traits.bpm,
        musicalKey: song.traits.key?.toString() ?? null,
        tuning: song.traits.tuning,
        durationSeconds: song.traits.durationSeconds,
        isrc: song.isrc?.toString() ?? null,
        notes: song.notes,
        take: song.take,
        closeness: song.closeness,
        finalMasterLinkId: song.finalMasterLinkId,
        versionLabel: song.metadata.versionLabel(),
        language: song.metadata.language()?.toString() ?? null,
        explicit: song.metadata.explicit() === null ? null : song.metadata.explicit() === true ? 1 : 0,
        instrumental: song.metadata.isInstrumental() ? 1 : 0,
        lyrics: song.lyrics?.toString() ?? null,
        previewStart: song.metadata.previewStart(),
        iswc: song.metadata.iswc()?.toString() ?? null,
        publisher: song.metadata.publisher(),
        followPhono: song.metadata.followsPhono() ? 1 : 0,
        sacemDeclaredOn: song.sacemDeclaredOn?.toString() ?? null,
        shelvedAt: song.shelvedAt?.toString() ?? null,
        createdAt: song.createdAt.toString(),
        updatedAt: song.updatedAt.toString(),
    };
}

export class SqliteSongRepository implements SongRepository {
    constructor(private readonly database: SqliteDatabase) {}

    add(song: Song): void {
        const data = song.toState();
        this.database.run(
            `INSERT INTO songs (id, title, bpm, musical_key, tuning, duration_seconds, isrc, notes, final_master_link_id, shelved_at, created_at, updated_at,
                version_label, language, explicit, instrumental, lyrics, preview_start_seconds, iswc, publisher, sacem_follow_phono, sacem_declared_on, take, closeness)
                VALUES (:id, :title, :bpm, :musicalKey, :tuning, :durationSeconds, :isrc, :notes, :finalMasterLinkId, :shelvedAt, :createdAt, :updatedAt,
                :versionLabel, :language, :explicit, :instrumental, :lyrics, :previewStart, :iswc, :publisher, :followPhono, :sacemDeclaredOn, :take, :closeness)`,
            songParams(data),
        );
        for (const stage of data.stages) {
            this.writeStage(data.id, stage);
        }
    }

    save(song: Song): void {
        const data = song.toState();
        const changed = this.database.run(
            `UPDATE songs SET title = :title, bpm = :bpm, musical_key = :musicalKey, tuning = :tuning, duration_seconds = :durationSeconds,
                isrc = :isrc, notes = :notes, final_master_link_id = :finalMasterLinkId, shelved_at = :shelvedAt, created_at = :createdAt,
                updated_at = :updatedAt, version_label = :versionLabel, language = :language, explicit = :explicit, instrumental = :instrumental,
                lyrics = :lyrics, preview_start_seconds = :previewStart, iswc = :iswc, publisher = :publisher, sacem_follow_phono = :followPhono,
                sacem_declared_on = :sacemDeclaredOn, take = :take, closeness = :closeness WHERE id = :id`,
            songParams(data),
        );
        if (changed === 0) {
            throw new NotFound(NotFoundSubject.Song, data.id);
        }
        this.database.run('DELETE FROM stages WHERE song_id = :song AND id NOT IN (SELECT value FROM json_each(:ids))', {
            song: data.id,
            ids: JSON.stringify(data.stages.map((stage) => stage.id)),
        });
        for (const stage of data.stages) {
            this.writeStage(data.id, stage);
        }
    }

    remove(song: Song): void {
        this.database.run('DELETE FROM songs WHERE id = :id', { id: song.id() });
    }

    get(id: Id<'Song'>): Song {
        const row = this.database.get<SongRow>(`${SONG_SELECT} WHERE id = :id`, { id });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.Song, id);
        }
        return songOf(row, this.database.all<StageRow>(`${STAGE_SELECT} WHERE song_id = :id ORDER BY position, id`, { id }));
    }

    getByStage(stageId: Id<'Stage'>): Song {
        const row = this.database.get<{ song_id: string }>('SELECT song_id FROM stages WHERE id = :id', { id: stageId });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.Stage, stageId);
        }
        return this.get(row.song_id as Id<'Song'>);
    }

    all(): Song[] {
        const stages = new Map<string, StageRow[]>();
        for (const stage of this.database.all<StageRow>(`${STAGE_SELECT} ORDER BY song_id, position, id`)) {
            stages.set(stage.song_id, [...(stages.get(stage.song_id) ?? []), stage]);
        }
        return this.database.all<SongRow>(`${SONG_SELECT} ORDER BY created_at, id`).map((row) => songOf(row, stages.get(row.id) ?? []));
    }

    byIsrc(isrc: Isrc): Song | null {
        const row = this.database.get<{ id: string }>('SELECT id FROM songs WHERE isrc = :isrc', { isrc: isrc.toString() });
        return row === undefined ? null : this.get(row.id as Id<'Song'>);
    }

    byIswc(iswc: Iswc): Song | null {
        const row = this.database.get<{ id: string }>('SELECT id FROM songs WHERE iswc = :iswc', { iswc: iswc.toString() });
        return row === undefined ? null : this.get(row.id as Id<'Song'>);
    }

    private writeStage(songId: Id<'Song'>, stage: StageData): void {
        this.database.run(
            `INSERT INTO stages (id, song_id, template_key, title, position, status, notes, started_at, completed_at)
                VALUES (:id, :song, :key, :title, :position, :status, :notes, :startedAt, :completedAt)
                ON CONFLICT (id) DO UPDATE SET template_key = excluded.template_key, title = excluded.title, position = excluded.position,
                    status = excluded.status, notes = excluded.notes, started_at = excluded.started_at, completed_at = excluded.completed_at`,
            {
                id: stage.id,
                song: songId,
                key: stage.key,
                title: stage.title,
                position: stage.position,
                status: stage.status,
                notes: stage.notes,
                startedAt: stage.startedAt?.toString() ?? null,
                completedAt: stage.completedAt?.toString() ?? null,
            },
        );
    }
}
