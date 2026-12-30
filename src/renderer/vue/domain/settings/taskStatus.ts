import type { TaskSharingView } from '../../../../contract/views';
import { translateError, type Translator } from '../errors/translateError';

export interface TaskStatusLine {
    readonly text: string;
    readonly tone: 'meta' | 'ink' | 'failed';
    readonly showFolder: boolean;
}

export interface TaskStatusClock {
    when(instant: string): string;
    day(instant: string): string;
    time(instant: string): string;
}

const UNEXPECTED = 'errors.shared.unexpected';

export function taskStatusLines(view: TaskSharingView, translator: Translator, clock: TaskStatusClock): TaskStatusLine[] {
    const lines: TaskStatusLine[] = [];
    const copy = view.target === 'mossydew' ? 'taskSharing.mossydew' : 'taskSharing';
    if (view.lastError !== null && view.lastFeedAt !== null) {
        const key = `errors.${view.lastError}`;
        lines.push({
            text: translator.t(`${copy}.failed`, {
                day: clock.day(view.lastFeedAt),
                time: clock.time(view.lastFeedAt),
                reason: translator.te(key) ? translator.t(key) : translator.t(UNEXPECTED),
            }),
            tone: 'failed',
            showFolder: view.target === 'super_productivity',
        });
    }
    if (!view.enabled) {
        return lines;
    }
    lines.push({
        text:
            view.lastSeenAt === null ? translator.t(`${copy}.never`) : translator.t(`${copy}.seen`, { when: clock.when(view.lastSeenAt) }),
        tone: 'meta',
        showFolder: false,
    });
    if (view.journalIssue !== null) {
        lines.push({ text: translator.t(`${copy}.journal.${view.journalIssue}`), tone: 'ink', showFolder: false });
    }
    if (view.lastAppliedAt !== null && view.lastAppliedCount > 0) {
        lines.push({
            text: translator.t(`${copy}.applied`, {
                n: view.lastAppliedCount,
                when: clock.when(view.lastAppliedAt),
                count: view.lastAppliedCount,
            }),
            tone: 'meta',
            showFolder: false,
        });
    }
    for (const refusal of view.refusals) {
        lines.push({
            text: translator.t('taskSharing.refused', { task: refusal.title, reason: translateError(refusal.error, translator) }),
            tone: 'ink',
            showFolder: false,
        });
    }
    return lines;
}
