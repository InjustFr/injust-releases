import { computed, getCurrentScope, inject, provide, reactive, ref, watch, type ComputedRef, type InjectionKey, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import type { DayString, ReleaseDetailView, SongsView, TrackView } from '../../../contract/views';
import type { ApiError } from '../domain/errors/ApiError';
import { useApi } from './useApi';
import { useReleaseSteps } from './useReleaseSteps';
import { useReleaseTracks } from './useReleaseTracks';
import { useToast } from './useToast';

export interface ReleasePageDialogs {
    promoting: TrackView | null;
    attaching: boolean;
    addingStep: boolean;
    editingStep: string | null;
    movingStep: string | null;
    updatingTemplate: boolean;
}

export type ReleasePage = ReturnType<typeof useReleaseSteps> &
    ReturnType<typeof useReleaseTracks> & {
        release: Ref<ReleaseDetailView | null>;
        composeRequests: Ref<number>;
        today: ComputedRef<DayString>;
        dialogs: ReleasePageDialogs;
    };

const KEY: InjectionKey<ReleasePage> = Symbol('release-page');

export function useShownRelease(id: Ref<string>) {
    const api = useApi();
    const router = useRouter();
    const toast = useToast();
    const scope = getCurrentScope();
    const release = ref<ReleaseDetailView | null>(null);
    const songs = ref<SongsView | null>(null);

    function failed(error: ApiError): void {
        toast.error(error.message);
        if (error.isNotFound()) {
            void router.replace('/releases');
        }
    }

    watch(
        id,
        (value) => {
            release.value = null;
            if (value !== '') {
                scope?.run(() => void api.load('show-release', { id: value }, release, failed).catch(() => undefined));
            }
        },
        { immediate: true },
    );
    void api.load('list-songs', {}, songs).catch(() => undefined);

    return { release, songs };
}

export function provideReleasePage(release: Ref<ReleaseDetailView | null>): ReleasePage {
    const page: ReleasePage = {
        ...useReleaseSteps(release),
        ...useReleaseTracks(release),
        release,
        composeRequests: ref(0),
        today: computed(() => release.value?.today ?? ''),
        dialogs: reactive<ReleasePageDialogs>({
            promoting: null,
            attaching: false,
            addingStep: false,
            editingStep: null,
            movingStep: null,
            updatingTemplate: false,
        }),
    };
    provide(KEY, page);
    return page;
}

export function useOptionalReleasePage(): ReleasePage | null {
    return inject(KEY, null);
}

export function useReleasePage(): ReleasePage {
    const page = inject(KEY, null);
    if (page === null) {
        throw new Error('useReleasePage() is used outside a release page.');
    }
    return page;
}
