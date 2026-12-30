import type { Ink } from '../domain/songs/ink';
import { inkChanges, type InkChange } from '../domain/songs/inkIn';
import { browserStore, readInkSeen, writeInkSeen } from '../infrastructure/songs/inkSeen';

type Titles = readonly { id: string; ink: Ink }[];

export function useInkSeen() {
    return {
        changed: (titles: Titles): InkChange[] => inkChanges(titles, readInkSeen(browserStore())),
        remember: (titles: Titles): void => {
            writeInkSeen(browserStore(), titles);
        },
    };
}
