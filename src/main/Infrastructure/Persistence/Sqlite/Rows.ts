export interface PreferencesRow {
    language: string | null;
    appearance: string;
    backup_enabled: number;
    backup_folder: string | null;
    last_backup_at: string | null;
    last_backup_error: string | null;
    onboarded_at: string | null;
}

export interface SongRow {
    id: string;
    title: string;
    bpm: number | null;
    musical_key: string | null;
    tuning: string | null;
    duration_seconds: number | null;
    isrc: string | null;
    notes: string | null;
    final_master_link_id: string | null;
    shelved_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface StageRow {
    id: string;
    song_id: string;
    template_key: string | null;
    title: string | null;
    position: number;
    status: string;
    notes: string | null;
    started_at: string | null;
    completed_at: string | null;
}

export interface SongReleaseRow {
    song_id: string;
    id: string;
    title: string;
    type: string;
    tone: string;
    release_on: string | null;
}

export interface LinkTargetRow {
    id: string;
    kind: string;
    song_id: string | null;
    stage_id: string | null;
    release_id: string | null;
    plan_step_id: string | null;
}
