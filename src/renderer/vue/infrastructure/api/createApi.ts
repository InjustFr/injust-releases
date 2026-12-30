import { getCurrentScope, onScopeDispose, ref, type Ref } from 'vue';
import type {
    ActionChannelName,
    ChannelName,
    CommandChannelName,
    QueryChannelName,
    ReadChannelName,
    RequestOf,
    ResponseOf,
} from '../../../../contract/channels';
import type { ErrorView } from '../../../../contract/envelope';
import type { InjustBridge } from '../../../../contract/bridge';
import { ApiError } from '../../domain/errors/ApiError';
import { queryKey } from './queryKey';

export type Failure = (error: ApiError) => void;

interface Follower {
    target: Ref<unknown>;
    failed: Failure | null;
}

interface Followed {
    channel: QueryChannelName;
    request: unknown;
    followers: Set<Follower>;
}

export function createApi(bridge: Pick<InjustBridge, 'invoke'>, translate: (error: ErrorView) => string) {
    const followed = new Map<string, Followed>();
    const fetching = new Map<string, Promise<unknown>>();
    const pending = ref(0);
    let generation = 0;

    async function send<C extends ChannelName>(channel: C, request: RequestOf<C>): Promise<ResponseOf<C>> {
        pending.value += 1;
        try {
            const plain = JSON.parse(JSON.stringify(request)) as RequestOf<C>;
            const envelope = await bridge.invoke(channel, plain);
            if (!envelope.ok) {
                throw new ApiError(envelope.error, translate(envelope.error));
            }
            return envelope.data;
        } finally {
            pending.value -= 1;
        }
    }

    function publish(key: string, data: unknown): void {
        followed.get(key)?.followers.forEach((follower) => {
            follower.target.value = data;
        });
    }

    function fail(key: string, error: ApiError): void {
        followed.get(key)?.followers.forEach((follower) => {
            follower.failed?.(error);
        });
    }

    function fetchFollowed(key: string, force: boolean): Promise<unknown> {
        const entry = followed.get(key);
        if (entry === undefined) {
            return Promise.resolve(null);
        }
        const inFlight = fetching.get(key);
        if (inFlight !== undefined && !force) {
            return inFlight;
        }
        const startedAt = generation;
        const request = send(entry.channel, entry.request as RequestOf<QueryChannelName>)
            .then((data) => {
                if (startedAt === generation) {
                    publish(key, data);
                }
                return data;
            })
            .catch((error: unknown) => {
                if (error instanceof ApiError && startedAt === generation) {
                    fail(key, error);
                }
                throw error;
            })
            .finally(() => {
                if (fetching.get(key) === request) {
                    fetching.delete(key);
                }
            });
        fetching.set(key, request);
        return request;
    }

    function unfollow(key: string, follower: Follower): void {
        const entry = followed.get(key);
        if (entry === undefined) {
            return;
        }
        entry.followers.delete(follower);
        if (entry.followers.size === 0) {
            followed.delete(key);
        }
    }

    function follow(key: string, channel: QueryChannelName, request: unknown, target: Ref<unknown>, failed: Failure | null): void {
        for (const [otherKey, entry] of followed) {
            for (const follower of entry.followers) {
                if (follower.target === target && otherKey !== key) {
                    unfollow(otherKey, follower);
                }
            }
        }
        const entry = followed.get(key) ?? { channel, request, followers: new Set<Follower>() };
        followed.set(key, entry);
        if ([...entry.followers].some((follower) => follower.target === target)) {
            return;
        }
        const follower: Follower = { target, failed };
        entry.followers.add(follower);
        if (getCurrentScope() !== undefined) {
            onScopeDispose(() => {
                unfollow(key, follower);
            });
        }
    }

    async function load<C extends QueryChannelName>(
        channel: C,
        request: RequestOf<C>,
        target: Ref<ResponseOf<C> | null>,
        failed: Failure | null = null,
    ): Promise<ResponseOf<C>> {
        const key = queryKey(channel, request);
        follow(key, channel, request, target, failed);
        return (await fetchFollowed(key, false)) as ResponseOf<C>;
    }

    async function refreshAll(): Promise<void> {
        await Promise.allSettled([...followed.keys()].map((key) => fetchFollowed(key, true)));
    }

    async function change<C extends CommandChannelName>(channel: C, request: RequestOf<C>): Promise<ResponseOf<C>> {
        const data = await send(channel, request);
        generation += 1;
        await refreshAll();
        return data;
    }

    return {
        pending,
        load,
        refreshAll,
        change,
        get: <C extends ReadChannelName>(channel: C, request: RequestOf<C>): Promise<ResponseOf<C>> => send(channel, request),
        act: <C extends ActionChannelName>(channel: C, request: RequestOf<C>): Promise<ResponseOf<C>> => send(channel, request),
        followedKeys: (): string[] => [...followed.keys()],
    };
}

export type Api = ReturnType<typeof createApi>;
