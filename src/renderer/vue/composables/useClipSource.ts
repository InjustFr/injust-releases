import { useI18n } from 'vue-i18n';
import type { ClipView } from '../../../contract/views';
import { useDayFormat } from './useDayFormat';
import { useToday } from './useToday';

export function useClipSource() {
    const { t } = useI18n();
    const format = useDayFormat();
    const today = useToday();
    return (clip: Pick<ClipView, 'source' | 'origin'>): string | null => {
        const origin = clip.origin;
        if (origin === null) {
            return null;
        }
        if ('song' in origin) {
            return t('footage.source.studio', { song: origin.song.title });
        }
        if ('shoot' in origin) {
            return t('footage.source.shoot', { day: format.value.day(origin.shoot.day, today.value) });
        }
        if (clip.source === 'other' || clip.source === 'studio') {
            const step = origin.step.title ?? t(`steps.${origin.step.templateKey ?? ''}.title`);
            return t('footage.source.other', { step, release: origin.release.title });
        }
        return t(`footage.source.${clip.source}`, { release: origin.release.title });
    };
}
