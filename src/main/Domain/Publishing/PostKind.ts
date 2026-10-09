export const PostKind = {
    CoverReveal: 'cover_reveal',
    TeaserSnippet: 'teaser_snippet',
    PresavePush: 'presave_push',
    Countdown: 'countdown',
    SongStory: 'song_story',
    StudioBts: 'studio_bts',
    LayerBreakdown: 'layer_breakdown',
    GuitarPlaythrough: 'guitar_playthrough',
    BassPlaythrough: 'bass_playthrough',
    VocalTake: 'vocal_take',
    ToneClip: 'tone_clip',
    GearSetup: 'gear_setup',
    AudioSnippet: 'audio_snippet',
    MoodBroll: 'mood_broll',
    LyricClip: 'lyric_clip',
    OutNow: 'out_now',
    TracklistMontage: 'tracklist_montage',
    Performance: 'performance',
    StrippedVersion: 'stripped_version',
    HowToPlay: 'how_to_play',
    Blooper: 'blooper',
    ReactionStitch: 'reaction_stitch',
    Milestone: 'milestone',
} as const;
export type PostKind = (typeof PostKind)[keyof typeof PostKind];

export const POST_KINDS: readonly PostKind[] = Object.values(PostKind);
