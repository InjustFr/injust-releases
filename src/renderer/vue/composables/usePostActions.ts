import { useI18n } from 'vue-i18n';
import type { DayString, PostView, PromotedSongView, PublishingView, VideoProgress, WorkStatus } from '../../../contract/views';
import {
    addedKey,
    undoAdd,
    undoDelete,
    undoPostChange,
    undoProgress,
    undoStart,
    undoStepTick,
    undoStop,
    undoSwap,
    type UndoCommand,
} from '../publishing/undo';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useDayFormat } from './useDayFormat';
import { useToast } from './useToast';
import { kindNameKey } from '../publishing/kinds';
import { postSeriesTitle } from '../series/list';

export interface PostEdit {
    songId: string | null;
    kind: PostView['kind'];
    title: string | null;
    notes: string | null;
    seriesId?: string | null;
}

export function usePostActions() {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const format = useDayFormat();
    const { t } = useI18n();

    const kindName = (post: Pick<PostView, 'kind' | 'title'> & Partial<Pick<PostView, 'song' | 'series'>>): string =>
        post.title ?? postSeriesTitle(post) ?? t(kindNameKey(post.kind));
    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function run(command: UndoCommand): Promise<void> {
        await api.change(command.channel, command.request);
    }

    const undoAction = (command: UndoCommand | null) =>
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

    const STATUS_TOASTS: Partial<Record<WorkStatus, string>> = {
        done: 'publishing.toast.published',
        skipped: 'publishing.toast.skipped',
        todo: 'publishing.toast.reopened',
    };

    async function setStatus(post: PostView, status: WorkStatus): Promise<boolean> {
        try {
            const step = post.step;
            if (step === null) {
                await api.change('set-post-status', { key: post.key, status });
            } else {
                await api.change('set-step-status', { stepId: step.id, status });
            }
            const key = STATUS_TOASTS[status];
            if (key !== undefined) {
                const undo = step === null ? undoPostChange(post) : undoStepTick(step.id, post.status);
                toast.success(t(key, { kind: kindName(post) }), undoAction(undo));
            }
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function setProgress(post: PostView, progress: VideoProgress): Promise<void> {
        try {
            await api.change('set-video-progress', { keys: [post.key], progress });
            toast.success(
                t(`publishing.toast.progress.${progress}`, { kind: kindName(post) }),
                undoAction(undoProgress([post.key], post.progress)),
            );
        } catch (error) {
            fail(error);
        }
    }

    async function markShoot(day: DayString, keys: readonly string[]): Promise<void> {
        const n = keys.length;
        await api.change('mark-shoot', { day, keys: [...keys] });
        toast.success(t('publishing.toast.shootDone', { n }, n), undoAction(undoProgress(keys, 'unshot')));
    }

    async function cut(keys: readonly string[]): Promise<boolean> {
        const n = keys.length;
        try {
            await api.change('set-video-progress', { keys: [...keys], progress: 'cut' });
            toast.success(t('publishing.toast.cutDone', { n }, n), undoAction(undoProgress(keys, 'shot')));
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function save(post: PostView, edit: PostEdit): Promise<void> {
        await api.change('edit-post', { key: post.key, ...edit });
        toast.success(t('publishing.toast.saved'), undoAction(undoPostChange(post)));
    }

    async function moveTo(post: PostView, day: DayString): Promise<void> {
        await api.change('move-post', { key: post.key, day });
        toast.success(
            t('publishing.toast.moved', { kind: kindName(post), dayYear: format.value.dayYear(day) }),
            undoAction(undoPostChange(post)),
        );
    }

    async function swap(post: PostView, other: PostView): Promise<void> {
        await api.change('swap-posts', { first: post.key, second: other.key });
        toast.success(
            t('publishing.toast.swapped', { first: format.value.dayYear(post.day), second: format.value.dayYear(other.day) }),
            undoAction(undoSwap(post.key, other.key)),
        );
    }

    async function add(before: readonly PostView[], day: DayString, edit: PostEdit): Promise<void> {
        const after = await api.change('add-post', { day, ...edit });
        const posts = [...after.missed, ...after.posts];
        const key = addedKey(before, posts);
        const added = posts.find((post) => post.key === key);
        toast.success(
            t('publishing.toast.added', { kind: kindName(added ?? edit), day: format.value.dayYear(day) }),
            undoAction(key === null ? null : undoAdd(key)),
        );
    }

    async function reset(post: PostView): Promise<void> {
        try {
            await api.change('reset-post', { key: post.key });
            toast.success(t('publishing.toast.reset'), undoAction(undoPostChange(post)));
        } catch (error) {
            fail(error);
        }
    }

    async function remove(post: PostView): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('confirm.deletePost.title'),
            body:
                post.clips.length === 0
                    ? t('confirm.deletePost.body', { day: format.value.dayYear(post.day), kind: kindName(post) })
                    : `${t('confirm.deletePost.body', { day: format.value.dayYear(post.day), kind: kindName(post) })} ${t('footage.confirm.picks', { n: post.clips.length }, post.clips.length)}`,
            action: t('confirm.deletePost.confirm'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('delete-post', { key: post.key });
            toast.success(t('publishing.toast.deleted', { day: format.value.dayYear(post.day) }), undoAction(undoDelete(post)));
        } catch (error) {
            fail(error);
        }
    }

    async function promote(songId: string, title: string, on: DayString): Promise<PublishingView> {
        const view = await api.change('start-promotion', { songId, on });
        toast.success(t('publishing.toast.promoted', { song: title, day: format.value.dayYear(on) }), undoAction(undoStart(songId, on)));
        return view;
    }

    async function stop(song: PromotedSongView, on: DayString, today: DayString): Promise<void> {
        const view = await api.change('stop-promotion', { songId: song.song.id, on });
        const after = [...view.songs, ...view.stopped].find((entry) => entry.song.id === song.song.id);
        const undo = undoAction(undoStop(song.song.id, on));
        if (on !== today) {
            toast.success(t('publishing.toast.stopsOn', { song: song.song.title, day: format.value.dayYear(on) }), undo);
            return;
        }
        const back = after?.backOn ?? null;
        const release = after?.backWith ?? null;
        toast.success(
            back === null || release === null
                ? t('publishing.toast.stopped', { song: song.song.title })
                : t('publishing.toast.stoppedBack', { song: song.song.title, day: format.value.dayYear(back), release: release.title }),
            undo,
        );
    }

    async function keep(song: PromotedSongView): Promise<void> {
        const on = song.stopsOn;
        if (on === null) {
            return;
        }
        try {
            await api.change('start-promotion', { songId: song.song.id, on });
            toast.success(t('publishing.toast.kept', { song: song.song.title }), undoAction(undoStart(song.song.id, on)));
        } catch (error) {
            fail(error);
        }
    }

    return { kindName, setStatus, setProgress, markShoot, cut, save, moveTo, swap, add, reset, remove, promote, stop, keep, fail };
}
