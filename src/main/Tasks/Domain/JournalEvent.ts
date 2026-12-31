import { Instant } from '../../Shared/Domain/Instant';
import { TaskItemId } from './TaskItemId';

export const JournalEventType = {
    Done: 'done',
    Reopened: 'reopened',
    Skipped: 'skipped',
} as const;
export type JournalEventType = (typeof JournalEventType)[keyof typeof JournalEventType];

const TYPES: readonly string[] = Object.values(JournalEventType);

export interface JournalEvent {
    readonly seq: number;
    readonly instance: string;
    readonly item: TaskItemId | null;
    readonly rawItem: string;
    readonly type: JournalEventType;
    readonly at: Instant;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export const JournalEvents = {
    parse(raw: unknown): JournalEvent | null {
        if (!isRecord(raw)) {
            return null;
        }
        const { seq, instance, item, type, at } = raw;
        if (
            typeof seq !== 'number' ||
            !Number.isSafeInteger(seq) ||
            seq < 1 ||
            typeof instance !== 'string' ||
            typeof item !== 'string' ||
            typeof type !== 'string' ||
            !TYPES.includes(type) ||
            typeof at !== 'string'
        ) {
            return null;
        }
        let instant: Instant;
        try {
            instant = Instant.of(at);
        } catch {
            return null;
        }
        return { seq, instance, item: TaskItemId.parse(item), rawItem: item, type: type as JournalEventType, at: instant };
    },

    inOrder(events: readonly JournalEvent[]): JournalEvent[] {
        return [...events].sort((a, b) => a.seq - b.seq);
    },
};
