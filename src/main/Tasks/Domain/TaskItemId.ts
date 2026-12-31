import { PostKey } from '../../Publishing/Domain/PostKey';
import { PostOrigin } from '../../Publishing/Domain/PostOrigin';
import { idOf, isId, type Id } from '../../Shared/Domain/Id';

export const TaskItemKind = {
    Step: 'step',
    Stage: 'stage',
    Post: 'post',
    Cut: 'cut',
    Shoot: 'shoot',
} as const;
export type TaskItemKind = (typeof TaskItemKind)[keyof typeof TaskItemKind];

type VideoKind = typeof TaskItemKind.Post | typeof TaskItemKind.Cut | typeof TaskItemKind.Shoot;

export type TaskItemRef =
    | { readonly kind: typeof TaskItemKind.Step; readonly id: Id<'PlanStep'> }
    | { readonly kind: typeof TaskItemKind.Stage; readonly id: Id<'Stage'> }
    | { readonly kind: VideoKind; readonly key: PostKey };

const VIDEO_KINDS: readonly string[] = [TaskItemKind.Post, TaskItemKind.Cut, TaskItemKind.Shoot];

const isVideoKind = (kind: string): kind is VideoKind => VIDEO_KINDS.includes(kind);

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
        return TaskItemId.video(TaskItemKind.Post, key);
    }

    static cut(key: PostKey): TaskItemId {
        return TaskItemId.video(TaskItemKind.Cut, key);
    }

    static shoot(key: PostKey): TaskItemId {
        return TaskItemId.video(TaskItemKind.Shoot, key);
    }

    private static video(kind: VideoKind, key: PostKey): TaskItemId {
        if (kind === TaskItemKind.Post && key.origin === PostOrigin.Step) {
            throw new RangeError(`A posting step is shared as its step: ${key.toString()}`);
        }
        return new TaskItemId({ kind, key }, `${kind}:${key.toString()}`);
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
        if (isVideoKind(kind)) {
            try {
                const key = PostKey.parse(rest);
                return kind === TaskItemKind.Post && key.origin === PostOrigin.Step ? null : TaskItemId.video(kind, key);
            } catch {
                return null;
            }
        }
        return null;
    }

    kind(): TaskItemKind {
        return this.ref.kind;
    }

    wireKind(): typeof TaskItemKind.Step | typeof TaskItemKind.Stage | typeof TaskItemKind.Post {
        return this.ref.kind === TaskItemKind.Cut || this.ref.kind === TaskItemKind.Shoot ? TaskItemKind.Post : this.ref.kind;
    }

    toString(): string {
        return this.raw;
    }
}
