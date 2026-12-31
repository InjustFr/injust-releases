import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ContributorsView, SongDetailView, SongsView } from '../../../contract/views';
import { ApiError } from '../domain/errors/ApiError';
import {
    draftOf,
    requestOf,
    sharesSet,
    viewRequest,
    type CreditDraft,
    type CreditsDraft,
    type WriterDraft,
} from '../domain/songCredits/draft';
import { sharesFor } from '../domain/songCredits/shares';
import { useApi } from './useApi';
import { useSheetDialogs } from './useSheetDialogs';
import { useBusyOpening } from './useSubmit';
import { useToast } from './useToast';

export function useCreditsDialog() {
    const { t } = useI18n();
    const api = useApi();
    const toast = useToast();
    const dialogs = useSheetDialogs();
    const sameAs = ref<string | null>(null);

    const song = ref<SongDetailView | null>(null);
    const people = ref<ContributorsView | null>(null);
    const songs = ref<SongsView | null>(null);
    const artistName = ref<string | null>(null);
    const writers = ref<WriterDraft[]>([]);
    const credits = ref<CreditDraft[]>([]);
    const setShares = ref(true);
    const { busy: saving, during } = useBusyOpening(() => dialogs.state.credits);
    const error = ref<string | null>(null);
    const sharesError = ref<string | null>(null);
    const notice = ref<string | null>(null);
    const target = computed(() => dialogs.state.credits);
    const open = computed({
        get: () => target.value !== null && song.value !== null,
        set: (value: boolean) => {
            if (!value) {
                dialogs.state.credits = null;
            }
        },
    });

    function fill(draft: CreditsDraft): void {
        writers.value = draft.writers;
        credits.value = draft.credits;
    }

    watch(
        target,
        (current) => {
            error.value = null;
            sharesError.value = null;
            notice.value = null;
            sameAs.value = null;
            song.value = null;
            if (current === null) {
                return;
            }
            void api.load('list-contributors', {}, people).catch(() => undefined);
            void api.load('list-songs', {}, songs).catch(() => undefined);
            api.get('show-settings', {})
                .then((settings) => {
                    artistName.value = settings.artist.artistName;
                })
                .catch(() => undefined);
            api.get('show-song', { id: current.songId })
                .then((loaded) => {
                    if (dialogs.state.credits === current) {
                        fill(draftOf(loaded.credits));
                        setShares.value = sharesSet(loaded.credits);
                        song.value = loaded;
                    }
                })
                .catch((failure: unknown) => {
                    if (dialogs.state.credits === current) {
                        dialogs.state.credits = null;
                    }
                    toast.failure(failure, t('common.unexpected'));
                });
        },
        { immediate: true },
    );

    const sameAsOptions = computed(() =>
        (songs.value?.songs ?? [])
            .filter((candidate) => candidate.id !== song.value?.id)
            .map((candidate) => ({ value: candidate.id, label: candidate.title })),
    );

    watch(sameAs, (id) => {
        if (id === null) {
            return;
        }
        const title = sameAsOptions.value.find((option) => option.value === id)?.label ?? '';
        sameAs.value = null;
        const current = target.value;
        api.get('show-song', { id })
            .then((other) => {
                if (dialogs.state.credits !== current) {
                    return;
                }
                if (other.credits.writers.length === 0 && other.credits.credits.length === 0) {
                    notice.value = t('songCredits.sameAsNone', { song: title });
                    return;
                }
                fill(draftOf(other.credits));
                setShares.value = sharesSet(other.credits);
                notice.value = t('songCredits.sameAsDone', { song: title });
            })
            .catch((failure: unknown) => {
                toast.failure(failure, t('common.unexpected'));
            });
    });

    async function save(): Promise<void> {
        const current = song.value;
        if (current === null || saving.value) {
            return;
        }
        error.value = null;
        sharesError.value = null;
        const shares = sharesFor(
            writers.value.map((writer) => writer.share),
            setShares.value,
        );
        if (shares === 'invalid') {
            sharesError.value = t('songCredits.shareInvalid');
            return;
        }
        const sent = dialogs.state.credits;
        const before = viewRequest(current.credits);
        await during(async () => {
            try {
                await api.change('set-song-credits', {
                    songId: current.id,
                    ...requestOf({ writers: writers.value, credits: credits.value }, shares),
                });
                if (dialogs.state.credits === sent) {
                    dialogs.state.credits = null;
                }
                toast.success(t('songCredits.toast.saved', { song: current.title }), {
                    label: t('common.undo'),
                    run: () =>
                        api
                            .change('set-song-credits', { songId: current.id, ...before })
                            .then(() => undefined)
                            .catch((failure: unknown) => {
                                toast.failure(failure, t('common.unexpected'));
                            }),
                });
            } catch (failure) {
                if (dialogs.state.credits !== sent) {
                    toast.failure(failure, t('common.unexpected'));
                    return;
                }
                const message = failure instanceof Error ? failure.message : t('common.unexpected');
                if (failure instanceof ApiError && failure.type === 'credits.shares_not_100') {
                    sharesError.value = message;
                } else {
                    error.value = message;
                }
            }
        });
    }

    return {
        song,
        people,
        artistName,
        writers,
        credits,
        setShares,
        saving,
        error,
        sharesError,
        notice,
        sameAs,
        sameAsOptions,
        open,
        fill,
        save,
    };
}
