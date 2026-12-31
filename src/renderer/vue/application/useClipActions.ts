import { useI18n } from 'vue-i18n';
import type { ClipView, DayString, PostKind } from '../../../contract/views';
import { clipTags, type Keep } from '../domain/footage/bulk';
import { undoMarkUsed, undoPick, undoSetPostClips, undoTag, undoUnpick, type FootageUndo } from '../domain/footage/undo';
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

    const said = (clips: readonly ClipView[], one: string, many: string): string => {
        const [first] = clips;
        return clips.length === 1 && first !== undefined ? t(one, { name: nameOf(first) }) : t(many, { n: clips.length }, clips.length);
    };

    async function tag(clips: readonly ClipView[], songId: string | null, kind: PostKind | null | Keep): Promise<void> {
        await api.change('tag-clips', { clips: clipTags(clips, songId, kind) });
        toast.success(said(clips, 'footage.toast.tagged', 'footage.toast.taggedMany'), undoAction(undoTag(clips)));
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

    async function markUsed(clips: readonly ClipView[], on: DayString): Promise<void> {
        await api.change('mark-clips-used', { clips: clips.map((clip) => ({ linkId: clip.link.id, on })) });
        toast.success(said(clips, 'footage.toast.used', 'footage.toast.usedMany'), undoAction(undoMarkUsed(clips)));
    }

    async function markUnused(clips: readonly ClipView[]): Promise<void> {
        try {
            await api.change('mark-clips-used', { clips: clips.map((clip) => ({ linkId: clip.link.id, on: null })) });
            toast.success(said(clips, 'footage.toast.unused', 'footage.toast.unusedMany'), undoAction(undoMarkUsed(clips)));
        } catch (error) {
            fail(error);
        }
    }

    const songList = () => api.get('list-songs', {});
    const footage = () => api.get('show-footage', {});
    const publishing = () => api.get('show-publishing', {});
    const importTargets = () =>
        Promise.all([footage().catch(() => null), songList().catch(() => null), api.get('show-series', {}).catch(() => null)]);

    return {
        songList,
        footage,
        publishing,
        importTargets,
        nameOf,
        open,
        reveal,
        quickLook,
        tag,
        pick,
        unpick,
        unpickLink,
        setPostClips,
        markUsed,
        markUnused,
        run,
        undoAction,
        fail,
    };
}
