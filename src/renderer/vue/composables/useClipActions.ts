import { useI18n } from 'vue-i18n';
import type { ClipView, DayString, PostKind } from '../../../contract/views';
import { undoMarkUsed, undoPick, undoSetPostClips, undoTag, undoUnpick, type FootageUndo } from '../footage/undo';
import { useApi } from './useApi';
import { useDayFormat } from './useDayFormat';
import { useToast } from './useToast';

export function useClipActions() {
    const api = useApi();
    const toast = useToast();
    const format = useDayFormat();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function run(command: FootageUndo): Promise<void> {
        await api.change(command.channel, command.request);
    }

    const undoAction = (command: FootageUndo | null) =>
        command === null
            ? null
            : {
                  label: t('common.undo'),
                  run: async () => {
                      try {
                          await run(command);
                      } catch (error) {
                          fail(error);
                      }
                  },
              };

    const nameOf = (clip: Pick<ClipView, 'link'>): string => clip.link.label ?? clip.link.name;

    function open(linkId: string): void {
        api.act('open-linked-file', { linkId }).catch(fail);
    }

    function reveal(linkId: string): void {
        api.act('reveal-linked-file', { linkId }).catch(fail);
    }

    function quickLook(linkId: string): void {
        api.act('quick-look-linked-file', { linkId }).catch(fail);
    }

    async function tag(clip: ClipView, songId: string | null, kind: PostKind | null): Promise<void> {
        await api.change('tag-clip', { linkId: clip.link.id, songId, kind });
        toast.success(t('footage.toast.tagged', { name: nameOf(clip) }), undoAction(undoTag(clip)));
    }

    async function pick(clip: ClipView, postKey: string, day: DayString): Promise<void> {
        await api.change('pick-clip', { linkId: clip.link.id, postKey });
        toast.success(t('footage.toast.picked', { name: nameOf(clip), day: format.value.dayYear(day) }), undoAction(undoPick(clip)));
    }

    async function unpick(clip: ClipView): Promise<void> {
        try {
            await api.change('unpick-clip', { linkId: clip.link.id });
            toast.success(t('footage.toast.unpicked', { name: nameOf(clip) }), undoAction(undoUnpick(clip)));
        } catch (error) {
            fail(error);
        }
    }

    async function unpickLink(linkId: string, name: string, postKey: string): Promise<void> {
        try {
            await api.change('unpick-clip', { linkId });
            toast.success(t('footage.toast.unpicked', { name }), undoAction({ channel: 'pick-clip', request: { linkId, postKey } }));
        } catch (error) {
            fail(error);
        }
    }

    async function setPostClips(postKey: string, linkIds: readonly string[], previous: readonly string[]): Promise<void> {
        await api.change('set-post-clips', { postKey, linkIds: [...linkIds] });
        toast.success(
            linkIds.length === 0 ? t('footage.pick.cleared') : t('footage.pick.toast', { n: linkIds.length }, linkIds.length),
            undoAction(undoSetPostClips(postKey, previous)),
        );
    }

    async function markUsed(clip: ClipView, on: DayString): Promise<void> {
        await api.change('mark-clip-used', { linkId: clip.link.id, on });
        toast.success(t('footage.toast.used', { name: nameOf(clip) }), undoAction(undoMarkUsed(clip)));
    }

    async function markUnused(clip: ClipView): Promise<void> {
        try {
            await api.change('mark-clip-used', { linkId: clip.link.id, on: null });
            toast.success(t('footage.toast.unused', { name: nameOf(clip) }), undoAction(undoMarkUsed(clip)));
        } catch (error) {
            fail(error);
        }
    }

    return { nameOf, open, reveal, quickLook, tag, pick, unpick, unpickLink, setPostClips, markUsed, markUnused, run, undoAction, fail };
}
