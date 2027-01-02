import type { MossyDewPending } from '../../../../Tasks/Domain/MossyDewLink';

export interface PreferencesRow {
    language: string | null;
    appearance: string;
    backup_enabled: number;
    backup_folder: string | null;
    last_backup_at: string | null;
    last_backup_error: string | null;
    onboarded_at: string | null;
    post_every_days: number;
    posts_day_before: number;
    posts_release_day: number;
    posts_day_after: number;
    post_platforms: string;
    shoot_batch: number;
    post_rhythm_before: string;
    rhythm_series_id: string | null;
    artist_name: string | null;
    label_name: string | null;
}

export interface PromotionMarkRow {
    id: string;
    song_id: string;
    day: string;
    mark: string;
    created_at: string;
}

export interface PostRow {
    id: string;
    slot: string | null;
    day: string;
    blank: number;
    song_id: string | null;
    kind: string | null;
    title: string | null;
    notes: string | null;
    status: string;
    completed_at: string | null;
    shot_at: string | null;
    cut_at: string | null;
    shoot_id: string | null;
    series_id: string | null;
    episode_from: string | null;
    covers_day: string | null;
    created_at: string;
    updated_at: string;
}

export interface SeriesRow {
    other_videos: string;
    id: string;
    name: string;
    premise: string | null;
    rules: string | null;
    kind: string | null;
    videos_per_shoot: number;
    state: string;
    every_days: number;
    first_on: string | null;
    state_before_rhythm: string | null;
    created_at: string;
    updated_at: string;
}

export interface ShootRow {
    id: string;
    day: string;
    series_id: string | null;
    created_at: string;
}

export interface SongRow {
    id: string;
    take: string | null;
    closeness: string | null;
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
    version_label: string | null;
    language: string | null;
    explicit: number | null;
    instrumental: number;
    lyrics: string | null;
    preview_start_seconds: number | null;
    iswc: string | null;
    publisher: string | null;
    sacem_follow_phono: number;
    sacem_declared_on: string | null;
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

export interface ReleaseRow {
    id: string;
    title: string;
    type: string;
    release_on: string | null;
    parent_id: string | null;
    tone: string;
    upc: string | null;
    cover_link_id: string | null;
    notes: string | null;
    celebrated_at: string | null;
    created_at: string;
    updated_at: string;
    genre: string | null;
    subgenre: string | null;
}

export interface TrackRow {
    release_id: string;
    song_id: string;
    position: number;
    added_at: string;
}

export interface PlanStepRow {
    id: string;
    release_id: string;
    template_key: string | null;
    title: string | null;
    notes: string | null;
    phase: string;
    offset_days: number;
    pinned_on: string | null;
    moved: number;
    status: string;
    position: number;
    completed_at: string | null;
    created_at: string;
}

export interface LinkPathRow {
    id: string;
    kind: string;
    song_id: string | null;
    stage_id: string | null;
    release_id: string | null;
    plan_step_id: string | null;
    shoot_id: string | null;
    is_directory: number;
    absolute_path: string | null;
    relative_path: string | null;
    root_path: string | null;
}

export interface LibraryRootRow {
    id: string;
    name: string;
    path: string;
    position: number;
    created_at: string;
}

export interface FileLinkRow {
    id: string;
    root_id: string | null;
    relative_path: string | null;
    absolute_path: string | null;
    is_directory: number;
    kind: string;
    label: string | null;
    version: number | null;
    song_id: string | null;
    stage_id: string | null;
    release_id: string | null;
    plan_step_id: string | null;
    shoot_id: string | null;
    added_at: string;
}

export interface TaskSharingRow {
    enabled: number;
    instance_id: string;
    feed_seq: number;
    journal_epoch: string | null;
    applied_through: number;
    last_feed_at: string | null;
    last_seen_at: string | null;
    last_applied_at: string | null;
    last_applied_count: number;
    refusals: string;
    last_error: string | null;
    target: string;
    mossydew_url: string | null;
    mossydew_token: string | null;
    mossydew_cursor: string | null;
}

export interface MossyDewLinkRow {
    item: string;
    task_id: string;
    revision: string | null;
    done: number;
    pending: MossyDewPending | null;
}

export interface ContributorRow {
    id: string;
    credited_name: string;
    legal_name: string | null;
    is_self: number;
    sacem_member: number;
    ipi: string | null;
    coad: string | null;
    created_at: string;
    updated_at: string;
}

export interface SongWriterRow {
    song_id: string;
    contributor_id: string;
    lyrics: number;
    music: number;
    share_bp: number | null;
    position: number;
}

export interface SongCreditRow {
    id: string;
    song_id: string;
    contributor_id: string;
    role: string;
    instrument: string | null;
    position: number;
}
export interface ClipRow {
    link_id: string;
    song_id: string | null;
    kind: string | null;
    post_key: string | null;
    used_on: string | null;
    created_at: string;
    updated_at: string;
}
