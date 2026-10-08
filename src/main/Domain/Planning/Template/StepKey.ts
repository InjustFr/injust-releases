export const StepKey = {
    MixApproved: 'mix_approved',
    MasterDelivered: 'master_delivered',
    InstrumentalBounced: 'instrumental_bounced',
    VisualBrief: 'visual_brief',
    PhotoShoot: 'photo_shoot',
    ArtworkReady: 'artwork_ready',
    LeadSingleOut: 'lead_single_out',
    SecondSingleOut: 'second_single_out',
    MetadataReady: 'metadata_ready',
    DistributionSubmitted: 'distribution_submitted',
    SacemDeclared: 'sacem_declared',
    PressKitUpdated: 'press_kit_updated',
    SpotifyPitch: 'spotify_pitch',
    MediaOutreach: 'media_outreach',
    CuratorsContacted: 'curators_contacted',
    PresaveLive: 'presave_live',
    TeasersReady: 'teasers_ready',
    CoverReveal: 'cover_reveal',
    TracklistReveal: 'tracklist_reveal',
    SnippetPosted: 'snippet_posted',
    CountdownPosted: 'countdown_posted',
    CanvasUploaded: 'canvas_uploaded',
    ProfilesUpdated: 'profiles_updated',
    ReleaseDayPosts: 'release_day_posts',
    Replies48h: 'replies_48h',
    YoutubeChecked: 'youtube_checked',
    VideoPosted: 'video_posted',
    SecondWave: 'second_wave',
    StatsReviewed: 'stats_reviewed',
} as const;
export type StepKey = (typeof StepKey)[keyof typeof StepKey];

export const STEP_KEYS: readonly StepKey[] = Object.values(StepKey);

export function isStepKey(raw: string): raw is StepKey {
    return (STEP_KEYS as readonly string[]).includes(raw);
}
