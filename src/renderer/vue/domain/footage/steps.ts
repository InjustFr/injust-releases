export const CLIP_STEP_KEYS = [
    'video_shoot',
    'shot_list_ready',
    'teasers_ready',
    'post_release_shoot',
    'second_batch_edited',
    'photo_shoot',
] as const;

export function takesClips(templateKey: string | null): boolean {
    return templateKey !== null && (CLIP_STEP_KEYS as readonly string[]).includes(templateKey);
}
