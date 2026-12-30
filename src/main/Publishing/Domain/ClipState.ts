import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { WorkStatus, WorkStatuses } from '../../Shared/Domain/WorkStatus';
import type { ClipFacts } from './ClipSources';
import type { PostKey } from './PostKey';
import type { PostKind } from './PostKind';

export const ClipState = {
    Used: 'used',
    Picked: 'picked',
    Unsorted: 'unsorted',
    Ready: 'ready',
} as const;
export type ClipState = (typeof ClipState)[keyof typeof ClipState];

export interface PickedPost {
    readonly key: PostKey;
    readonly day: Day;
    readonly status: WorkStatus;
    readonly kind: PostKind | null;
    readonly songId: Id<'Song'> | null;
}

export interface ClipReading {
    readonly state: ClipState;
    readonly post: PickedPost | null;
    readonly usedOn: Day | null;
    readonly usedByHand: boolean;
    readonly skipped: boolean;
}

export const ClipStates = {
    of(clip: ClipFacts, post: PickedPost | null): ClipReading {
        if (clip.usedOn !== null) {
            return { state: ClipState.Used, post: null, usedOn: clip.usedOn, usedByHand: true, skipped: false };
        }
        if (post !== null) {
            if (post.status === WorkStatus.Done) {
                return { state: ClipState.Used, post, usedOn: post.day, usedByHand: false, skipped: false };
            }
            return { state: ClipState.Picked, post, usedOn: null, usedByHand: false, skipped: !WorkStatuses.isOpen(post.status) };
        }
        return {
            state: clip.kind === null ? ClipState.Unsorted : ClipState.Ready,
            post: null,
            usedOn: null,
            usedByHand: false,
            skipped: false,
        };
    },
};
