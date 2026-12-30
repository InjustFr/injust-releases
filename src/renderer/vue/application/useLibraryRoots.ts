import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { LibraryRootView, LibraryView } from '../../../contract/views';
import { rootNameFor } from '../domain/library/roots';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useToast } from './useToast';

export type RootNameMode = 'add' | 'rename';

interface RootNameState {
    open: boolean;
    mode: RootNameMode;
    path: string;
    root: LibraryRootView | null;
    name: string;
}

const state = reactive<RootNameState>({ open: false, mode: 'add', path: '', root: null, name: '' });

const parentFolder = (path: string): string => path.slice(0, Math.max(1, path.lastIndexOf('/')));

export function folderOfFile(file: { absolutePath: string; isDirectory: boolean }): string {
    return file.isDirectory ? file.absolutePath : parentFolder(file.absolutePath);
}

export function useLibraryRoots() {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function chooseFolder(): Promise<string | null> {
        const chosen = await api.act('choose-paths', { purpose: 'library-root' });
        return chosen.canceled ? null : (chosen.paths[0] ?? null);
    }

    async function add(path: string | null = null): Promise<void> {
        try {
            const folder = path ?? (await chooseFolder());
            if (folder === null) {
                return;
            }
            const library = await api.get('show-library', {});
            state.mode = 'add';
            state.root = null;
            state.path = folder;
            state.name = rootNameFor(
                folder,
                library.roots.map((root) => root.name),
                'parent',
            );
            state.open = true;
        } catch (error) {
            fail(error);
        }
    }

    function rename(root: LibraryRootView): void {
        state.mode = 'rename';
        state.root = root;
        state.path = root.path;
        state.name = root.name;
        state.open = true;
    }

    async function submit(name: string): Promise<LibraryView> {
        if (state.mode === 'rename' && state.root !== null) {
            const view = await api.change('rename-library-root', { id: state.root.id, name });
            state.open = false;
            toast.success(t('library.renamed', { name: name.trim() }));
            return view;
        }
        const view = await api.change('add-library-root', { path: state.path, name });
        state.open = false;
        const added = view.roots.find((root) => root.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase());
        const count = added?.linkCount ?? 0;
        toast.success(
            count > 0 ? t('library.addedConverted', { name: name.trim(), n: count }, count) : t('library.added', { name: name.trim() }),
        );
        return view;
    }

    async function relocate(root: LibraryRootView): Promise<void> {
        try {
            const folder = await chooseFolder();
            if (folder === null) {
                return;
            }
            await api.change('move-library-root', { id: root.id, path: folder });
            toast.success(t('library.moved', { name: root.name, n: root.linkCount }, root.linkCount));
        } catch (error) {
            fail(error);
        }
    }

    async function remove(root: LibraryRootView): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('confirm.removeRoot.title', { name: root.name }),
            body: t('confirm.removeRoot.body', { n: root.linkCount }, root.linkCount),
            action: t('confirm.removeRoot.action'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('remove-library-root', { id: root.id });
            toast.success(t('library.removed', { name: root.name }));
        } catch (error) {
            fail(error);
        }
    }

    function show(root: LibraryRootView): void {
        api.act('show-library-root', { id: root.id }).catch(fail);
    }

    return { state, add, rename, submit, relocate, remove, show };
}

export function useLibraryView(report?: (error: unknown) => void) {
    const view = ref<LibraryView | null>(null);
    void useApi()
        .load('show-library', {}, view)
        .catch((error: unknown) => report?.(error));
    return view;
}
