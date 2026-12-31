import { useI18n } from 'vue-i18n';
import type { RowMenuId } from '../../../contract/channels';
import type { FileLinkView } from '../../../contract/views';
import { fileMenu, openLabelKey, primaryAction } from '../domain/files/fileActions';
import { SEPARATOR, type MenuEntry } from '../domain/ui/menu';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { folderOfFile, useLibraryRoots } from './useLibraryRoots';
import { useLinkEditor } from './useLinkEditor';
import { useToast } from './useToast';

export type FileHandlers = Partial<Record<RowMenuId, () => void>>;

export interface FileContext {
    owner: string;
    cover: boolean;
}

const LABELS: Partial<Record<RowMenuId, string>> = {
    play: 'files.play',
    'play-as-b': 'files.playAsB',
    compare: 'files.compare',
    'show-in-finder': 'common.showInFinder',
    'copy-path': 'common.copyPath',
    'mark-final': 'files.markFinal',
    'use-as-artwork': 'files.useAsArtwork',
    'attach-stage': 'files.attachStage',
    'attach-song': 'files.attachSong',
    'change-kind': 'files.changeKind',
    rename: 'files.rename',
    'set-version': 'files.setVersion',
    locate: 'files.locate',
    'add-folder-to-library': 'files.addFolderToLibrary',
    unlink: 'files.unlink',
};

export function useFileActions() {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const editor = useLinkEditor();
    const roots = useLibraryRoots();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function unlink(file: FileLinkView, context: FileContext): Promise<void> {
        const name = file.label ?? file.name;
        if (file.final || context.cover) {
            const key = file.final ? 'confirm.unlinkFinal' : 'confirm.unlinkCover';
            const confirmed = await confirm.ask({
                title: t(`${key}.title`, { n: file.version ?? 0, name }),
                body: t(`${key}.body`, { song: context.owner, title: context.owner }),
                action: t(`${key}.action`),
                danger: true,
            });
            if (!confirmed) {
                return;
            }
        }
        try {
            await api.change('unlink-file', { linkId: file.id });
            toast.success(t('files.unlinked', { name }));
        } catch (error) {
            fail(error);
        }
    }

    async function chooseFinal(songId: string, file: FileLinkView): Promise<void> {
        try {
            await api.change('choose-final-master', { songId, linkId: file.id });
            toast.success(t('files.finalSet', { n: file.version ?? 0 }));
        } catch (error) {
            fail(error);
        }
    }

    function builtIn(file: FileLinkView, context: FileContext): FileHandlers {
        return {
            'open-file': () => {
                api.act('open-linked-file', { linkId: file.id }).catch(fail);
            },
            'show-in-finder': () => {
                api.act('reveal-linked-file', { linkId: file.id }).catch(fail);
            },
            'copy-path': () => {
                navigator.clipboard.writeText(file.absolutePath).then(() => {
                    toast.success(t('common.pathCopied'));
                }, fail);
            },
            'mark-final': () => {
                void chooseFinal(file.target.id, file);
            },
            'use-as-artwork': () => {
                api.change('choose-cover', { releaseId: file.target.id, linkId: file.id }).then(() => {
                    toast.success(t('files.artworkSet'));
                }, fail);
            },
            'change-kind': () => {
                editor.open(file, 'kind');
            },
            rename: () => {
                editor.open(file, 'rename');
            },
            'set-version': () => {
                editor.open(file, 'version');
            },
            'add-folder-to-library': () => {
                void roots.add(folderOfFile(file));
            },
            unlink: () => {
                void unlink(file, context);
            },
        };
    }

    function menu(file: FileLinkView, context: FileContext, extra: FileHandlers = {}): MenuEntry[] {
        const handlers = { ...builtIn(file, context), ...extra };
        return fileMenu(file).flatMap((id): MenuEntry[] => {
            if (id === 'separator') {
                return [SEPARATOR];
            }
            const run = handlers[id];
            if (run === undefined) {
                return [];
            }
            const label = id === 'open-file' ? t(openLabelKey(file)) : t(LABELS[id] ?? 'common.open');
            return [{ id, label, run, danger: id === 'unlink' }];
        });
    }

    function primary(file: FileLinkView, context: FileContext, extra: FileHandlers = {}): { label: string; run: () => void } | null {
        const handlers = { ...builtIn(file, context), ...extra };
        const action = primaryAction(file);
        if (action === 'play') {
            return null;
        }
        if (action === 'locate') {
            const run = handlers.locate;
            return run === undefined ? null : { label: t('files.locate'), run };
        }
        if (action === 'show-in-finder') {
            const run = handlers['show-in-finder'];
            return run === undefined ? null : { label: t('common.showInFinder'), run };
        }
        const run = handlers['open-file'];
        return run === undefined ? null : { label: t(openLabelKey(file)), run };
    }

    return { menu, primary, unlink, chooseFinal };
}
