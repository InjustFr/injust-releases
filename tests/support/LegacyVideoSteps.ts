import { DatabaseSync } from 'node:sqlite';
import { ulid } from 'ulid';
import type { PlanPhase, ReleaseType } from '../../src/contract/views';

export interface LegacyVideoStep {
    readonly key: string;
    readonly phase: PlanPhase;
    readonly position: number;
    readonly offsets: Readonly<Record<ReleaseType, number>>;
}

export const LEGACY_VIDEO_STEPS: readonly LegacyVideoStep[] = [
    { key: 'teasers_ready', phase: 'promotion', position: 16, offsets: { single: -21, ep: -21, album: -21 } },
    { key: 'shot_list_ready', phase: 'visuals', position: 29, offsets: { single: -42, ep: -42, album: -56 } },
    { key: 'video_shoot', phase: 'visuals', position: 30, offsets: { single: -35, ep: -35, album: -49 } },
    { key: 'post_release_shoot', phase: 'visuals', position: 35, offsets: { single: 14, ep: 14, album: 14 } },
    { key: 'second_batch_edited', phase: 'promotion', position: 36, offsets: { single: 21, ep: 21, album: 21 } },
];

export function insertLegacyVideoSteps(
    databaseFile: string,
    releases: readonly (readonly [string, ReleaseType])[],
    createdAt: string,
): void {
    const database = new DatabaseSync(databaseFile);
    try {
        const insert = database.prepare(
            `INSERT INTO plan_steps (id, release_id, template_key, title, notes, phase, offset_days, pinned_on, moved, status, position, completed_at, created_at)
                SELECT :id, :release, :key, NULL, NULL, :phase, :offsetDays, NULL, 0, 'todo', :position, NULL, :createdAt
                WHERE NOT EXISTS (SELECT 1 FROM plan_steps WHERE release_id = :release AND template_key = :key)`,
        );
        for (const [releaseId, type] of releases) {
            for (const step of LEGACY_VIDEO_STEPS) {
                insert.run({
                    id: ulid(),
                    release: releaseId,
                    key: step.key,
                    phase: step.phase,
                    offsetDays: step.offsets[type],
                    position: step.position,
                    createdAt,
                });
            }
        }
    } finally {
        database.close();
    }
}
