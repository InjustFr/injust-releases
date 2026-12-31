import { FILE_KINDS, type FileKind } from '../../../Domain/FileKind';
import { LinkTargetType, type LinkTarget } from '../../../Domain/LinkTarget';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';

interface TargetColumns {
    readonly id: string;
    readonly song_id: string | null;
    readonly stage_id: string | null;
    readonly release_id: string | null;
    readonly plan_step_id: string | null;
    readonly shoot_id: string | null;
}

export const FileLinkRows = {
    target(row: TargetColumns): LinkTarget {
        if (row.song_id !== null) {
            return { type: LinkTargetType.Song, id: row.song_id };
        }
        if (row.stage_id !== null) {
            return { type: LinkTargetType.Stage, id: row.stage_id };
        }
        if (row.release_id !== null) {
            return { type: LinkTargetType.Release, id: row.release_id };
        }
        if (row.plan_step_id !== null) {
            return { type: LinkTargetType.PlanStep, id: row.plan_step_id };
        }
        if (row.shoot_id !== null) {
            return { type: LinkTargetType.Shoot, id: row.shoot_id };
        }
        throw new Error(`File link ${row.id} has no target.`);
    },

    kind(raw: string): FileKind {
        return RowValues.oneOf(raw, FILE_KINDS, 'file kind');
    },
};
