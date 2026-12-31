import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { OptionalText } from '../../Shared/Domain/OptionalText';
import { Title } from '../../Shared/Domain/Title';
import { WorkStatus, WorkStatuses } from '../../Shared/Domain/WorkStatus';
import { EmptyStageTitle } from './Exception/EmptyStageTitle';
import type { StageKey } from './StageKey';

export const STAGE_TITLE_MAX = 60;
export const STAGE_NOTES_MAX = 2000;

export interface StageData {
    id: Id<'Stage'>;
    key: StageKey | null;
    title: string | null;
    position: number;
    status: WorkStatus;
    notes: string | null;
    startedAt: Instant | null;
    completedAt: Instant | null;
}

export class Stage {
    private constructor(private readonly data: StageData) {}

    static fromTemplate(id: Id<'Stage'>, key: StageKey, position: number, status: WorkStatus, now: Instant): Stage {
        return new Stage({
            id,
            key,
            title: null,
            position,
            status: WorkStatus.Todo,
            notes: null,
            startedAt: null,
            completedAt: null,
        }).withStatus(status, now);
    }

    static custom(id: Id<'Stage'>, title: string, position: number): Stage {
        const normalized = Title.normalize(title, STAGE_TITLE_MAX);
        if (normalized === '') {
            throw new EmptyStageTitle();
        }
        return new Stage({
            id,
            key: null,
            title: normalized,
            position,
            status: WorkStatus.Todo,
            notes: null,
            startedAt: null,
            completedAt: null,
        });
    }

    static restore(data: StageData): Stage {
        return new Stage({ ...data });
    }

    toState(): StageData {
        return { ...this.data };
    }

    id(): Id<'Stage'> {
        return this.data.id;
    }

    key(): StageKey | null {
        return this.data.key;
    }

    title(): string | null {
        return this.data.title;
    }

    position(): number {
        return this.data.position;
    }

    status(): WorkStatus {
        return this.data.status;
    }

    notes(): string | null {
        return this.data.notes;
    }

    startedAt(): Instant | null {
        return this.data.startedAt;
    }

    completedAt(): Instant | null {
        return this.data.completedAt;
    }

    is(key: StageKey): boolean {
        return this.data.key === key;
    }

    isOpen(): boolean {
        return WorkStatuses.isOpen(this.data.status);
    }

    isClosed(): boolean {
        return WorkStatuses.isClosed(this.data.status);
    }

    withStatus(status: WorkStatus, now: Instant): Stage {
        if (status === this.data.status) {
            return this;
        }
        const starts = status === WorkStatus.InProgress || status === WorkStatus.Done;
        return new Stage({
            ...this.data,
            status,
            startedAt: this.data.startedAt ?? (starts ? now : null),
            completedAt: WorkStatuses.isClosed(status) ? now : null,
        });
    }

    renamed(title: string | null): Stage {
        const normalized = title === null ? '' : Title.normalize(title, STAGE_TITLE_MAX);
        if (normalized !== '') {
            return new Stage({ ...this.data, title: normalized });
        }
        if (this.data.key === null) {
            throw new EmptyStageTitle();
        }
        return new Stage({ ...this.data, title: null });
    }

    described(notes: string | null): Stage {
        return new Stage({ ...this.data, notes: OptionalText.of(notes, STAGE_NOTES_MAX) });
    }

    at(position: number): Stage {
        return position === this.data.position ? this : new Stage({ ...this.data, position });
    }
}
