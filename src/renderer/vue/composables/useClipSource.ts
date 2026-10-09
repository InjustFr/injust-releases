import { useI18n } from 'vue-i18n';
import type { ClipView } from '../../../contract/views';

export function useClipSource() {
    const { t } = useI18n();
    return (clip: Pick<ClipView, 'source' | 'origin'>): string | null => {
        const origin = clip.origin;
        if (origin === null) {
            return null;
        }
        if ('song' in origin) {
            return t('footage.source.studio', { song: origin.song.title });
        }
        if (clip.source === 'other' || clip.source === 'studio') {
            const step = origin.step.title ?? t(`steps.${origin.step.templateKey ?? ''}.title`);
            return t('footage.source.other', { step, release: origin.release.title });
        }
        return t(`footage.source.${clip.source}`, { release: origin.release.title });
    };
}
