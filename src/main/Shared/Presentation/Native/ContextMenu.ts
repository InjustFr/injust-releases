import type { RowMenuId } from '../../../../contract/channels';

export interface ContextMenuItem {
    readonly id: RowMenuId;
    readonly label: string;
    readonly enabled: boolean;
    readonly separator: boolean;
}

export interface ContextMenu {
    popup(items: readonly ContextMenuItem[]): Promise<RowMenuId | null>;
}
