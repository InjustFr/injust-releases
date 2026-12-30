import type { FootageSource, PostKind, PromotionPhase } from '../../../../contract/views';

export interface PostKindRow {
    readonly key: PostKind;
    readonly sources: readonly FootageSource[];
    readonly byHand: boolean;
}

export const POST_KINDS: readonly PostKindRow[] = [
    { key: 'cover_reveal', sources: ['art'], byHand: false },
    { key: 'teaser_snippet', sources: ['video_shoot'], byHand: false },
    { key: 'presave_push', sources: ['video_shoot'], byHand: false },
    { key: 'countdown', sources: ['video_shoot'], byHand: false },
    { key: 'song_story', sources: ['video_shoot', 'post_release_shoot'], byHand: false },
    { key: 'studio_bts', sources: ['studio'], byHand: false },
    { key: 'layer_breakdown', sources: ['screen'], byHand: false },
    { key: 'guitar_playthrough', sources: ['video_shoot', 'post_release_shoot'], byHand: false },
    { key: 'bass_playthrough', sources: ['video_shoot', 'post_release_shoot'], byHand: false },
    { key: 'vocal_take', sources: ['video_shoot', 'studio'], byHand: false },
    { key: 'tone_clip', sources: ['screen'], byHand: false },
    { key: 'gear_setup', sources: ['photo'], byHand: false },
    { key: 'audio_snippet', sources: ['photo', 'art'], byHand: false },
    { key: 'mood_broll', sources: ['video_shoot'], byHand: false },
    { key: 'lyric_clip', sources: ['video_shoot'], byHand: false },
    { key: 'out_now', sources: ['video_shoot'], byHand: false },
    { key: 'tracklist_montage', sources: ['video_shoot'], byHand: false },
    { key: 'performance', sources: ['video_shoot', 'post_release_shoot'], byHand: false },
    { key: 'stripped_version', sources: ['post_release_shoot'], byHand: false },
    { key: 'how_to_play', sources: ['post_release_shoot'], byHand: false },
    { key: 'blooper', sources: ['studio'], byHand: false },
    { key: 'reaction_stitch', sources: ['day'], byHand: true },
    { key: 'milestone', sources: ['day'], byHand: true },
];

export const PROMOTION_PHASES: readonly PromotionPhase[] = ['pre', 'fresh', 'settling', 'catalogue'];

export const PHASE_KINDS: Readonly<Record<PromotionPhase, readonly PostKind[]>> = {
    pre: ['studio_bts', 'song_story', 'mood_broll', 'vocal_take', 'presave_push', 'guitar_playthrough', 'audio_snippet', 'teaser_snippet'],
    fresh: [
        'guitar_playthrough',
        'lyric_clip',
        'layer_breakdown',
        'vocal_take',
        'performance',
        'bass_playthrough',
        'studio_bts',
        'how_to_play',
        'stripped_version',
        'blooper',
    ],
    settling: [
        'performance',
        'how_to_play',
        'stripped_version',
        'guitar_playthrough',
        'lyric_clip',
        'tone_clip',
        'song_story',
        'bass_playthrough',
        'blooper',
        'layer_breakdown',
    ],
    catalogue: [
        'audio_snippet',
        'gear_setup',
        'tone_clip',
        'guitar_playthrough',
        'how_to_play',
        'performance',
        'blooper',
        'mood_broll',
        'layer_breakdown',
    ],
};
