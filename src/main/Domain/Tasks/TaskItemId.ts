import { PostKey } from '../Publishing/PostKey';
import { PostOrigin } from '../Publishing/PostOrigin';
import { idOf, isId, type Id } from '../Shared/Id';

export const TaskItemKind = {
    Step: 'step',
    Stage: 'stage',
    Post: 'post',
} as const;
export type TaskItemKind = (typeof TaskItemKind)[keyof typeof TaskItemKind];

export type TaskItemRef =
    | { readonly kind: typeof TaskItemKind.Step; readonly id: Id<'PlanStep'> }
    | { readonly kind: typeof TaskItemKind.Stage; readonly id: Id<'Stage'> }
    | { readonly kind: typeof TaskItemKind.Post; readonly key: PostKey };

export class TaskItemId {
    private constructor(
        readonly ref: TaskItemRef,
        private readonly raw: string,
    ) {}

    static step(id: Id<'PlanStep'>): TaskItemId {
        return new TaskItemId({ kind: TaskItemKind.Step, id }, `step:${id}`);
    }

    static stage(id: Id<'Stage'>): TaskItemId {
        return new TaskItemId({ kind: TaskItemKind.Stage, id }, `stage:${id}`);
    }

    static post(key: PostKey): TaskItemId {
        if (key.origin === PostOrigin.Step) {
            throw new RangeError(`A posting step is shared as its step: ${key.toString()}`);
        }
        return new TaskItemId({ kind: TaskItemKind.Post, key }, `post:${key.toString()}`);
    }

    static parse(raw: string): TaskItemId | null {
        const at = raw.indexOf(':');
        const kind = raw.slice(0, at);
        const rest = raw.slice(at + 1);
        if (at === -1) {
            return null;
        }
        if (kind === TaskItemKind.Step && isId(rest)) {
            return TaskItemId.step(idOf<'PlanStep'>(rest));
        }
        if (kind === TaskItemKind.Stage && isId(rest)) {
            return TaskItemId.stage(idOf<'Stage'>(rest));
        }
        if (kind === TaskItemKind.Post) {
            try {
                const key = PostKey.parse(rest);
                return key.origin === PostOrigin.Step ? null : TaskItemId.post(key);
            } catch {
                return null;
            }
        }
        return null;
    }

    kind(): TaskItemKind {
        return this.ref.kind;
    }

    toString(): string {
        return this.raw;
    }
}
