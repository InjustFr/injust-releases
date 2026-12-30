import { computed, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type { FileLinkView, LibraryView } from '../../../contract/views';
import { missingRootOf, missingRootsOf, type MissingRoot } from '../domain/files/rootMissing';

export interface RootMissing {
    readonly rootMissing: (file: FileLinkView) => MissingRoot | null;
    readonly openLibrary: (file: FileLinkView) => { label: string; run: () => void } | null;
}

export function useRootMissing(library: Readonly<Ref<LibraryView | null>>): RootMissing {
    const { t } = useI18n();
    const router = useRouter();
    const roots = computed(() => missingRootsOf(library.value));
    const rootMissing = (file: FileLinkView): MissingRoot | null => missingRootOf(file, roots.value);
    return {
        rootMissing,
        openLibrary: (file) =>
            rootMissing(file) === null
                ? null
                : {
                      label: t('files.openLibrary'),
                      run: () => {
                          void router.push('/library');
                      },
                  },
    };
}
