import { reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ChoosePathsPurpose } from '../../../contract/channels';
import type { FileKind, LinkReportView, LinkTargetType } from '../../../contract/views';
import { useApi } from './useApi';
import { folderOfFile, useLibraryRoots } from './useLibraryRoots';
import { useToast } from './useToast';

export interface LinkTarget {
    type: LinkTargetType;
    id: string;
}

const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

const fresh = reactive(new Set<string>());

export const isFreshLink = (linkId: string): boolean => fresh.has(linkId);

export function rememberFreshLinks(ids: readonly string[]): void {
    for (const id of ids) {
        fresh.add(id);
    }
}

export function useLinkPaths() {
    const api = useApi();
    const toast = useToast();
    const roots = useLibraryRoots();
    const { t } = useI18n();

    function report(result: LinkReportView, name: string): void {
        const skipped = result.skipped[0];
        const outside = result.linked.find((link) => link.root === null);
        if (result.linked.length === 0 && skipped !== undefined) {
            toast.info(
                skipped.reason === 'not_found'
                    ? t('files.linkedNotFound', { name: baseName(skipped.path) })
                    : t('files.linkedNone', { name: baseName(skipped.path) }),
            );
        } else if (outside !== undefined) {
            toast.info(t('files.linkedOutside', { name: outside.name }), {
                label: t('files.addFolderToLibrary'),
                run: () => void roots.add(folderOfFile(outside)),
            });
        } else if (skipped !== undefined) {
            toast.success(t('files.linkedSkipped', { n: result.linked.length, name: baseName(skipped.path) }));
        } else {
            toast.success(t('files.linked', { n: result.linked.length, target: name }, result.linked.length));
        }
    }

    return async (target: LinkTarget, name: string, paths: string[], kind: FileKind | null = null): Promise<LinkReportView | null> => {
        try {
            const result = await api.change('link-files', { target, paths, kind });
            rememberFreshLinks(result.linked.map((link) => link.id));
            report(result, name);
            return result;
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
            return null;
        }
    };
}

export function useChoosePaths() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    return async (purpose: ChoosePathsPurpose = 'link-files'): Promise<string[]> => {
        try {
            const chosen = await api.act('choose-paths', { purpose });
            return chosen.canceled ? [] : chosen.paths;
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
            return [];
        }
    };
}

export function useLinkFiles() {
    const choose = useChoosePaths();
    const link = useLinkPaths();

    return async (
        target: LinkTarget,
        name: string,
        kind: FileKind | null = null,
        purpose: ChoosePathsPurpose = 'link-files',
    ): Promise<LinkReportView | null> => {
        const paths = await choose(purpose);
        return paths.length === 0 ? null : link(target, name, paths, kind);
    };
}
