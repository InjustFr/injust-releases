import { Instant } from '../../../Shared/Domain/Instant';
import { boundedAnswer } from '../../../Shared/Infrastructure/Http/BoundedAnswer';
import type { FetchContext, FetchedPost, TokenPlatform } from '../../Application/StatsPlatform';
import { StatsPlatformFailed } from '../../Domain/Exception/StatsPlatformFailed';
import type { MetricKey, MetricValues } from '../../Domain/Metrics';
import { StatsFailure } from '../../Domain/StatsFailure';
import { STATS_ROWS_MAX } from '../../Domain/StatLimits';
import { InstagramRequest } from './InstagramRequest';

const ANSWER_MAX_BYTES = 4 * 1024 * 1024;
const PAGE = 50;
const AT_ONCE = 4;
const REFUSED_CODES = [10, 190, 200];
const LIMIT_CODES = [4, 17, 32, 613];
const NO_FIGURES_CODE = 100;

const METRICS: readonly (readonly [string, MetricKey])[] = [
    ['views', 'views'],
    ['reach', 'reach'],
    ['likes', 'likes'],
    ['comments', 'comments'],
    ['shares', 'shares'],
    ['saved', 'saves'],
];

class NoFigures extends Error {}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const incomplete = (): StatsPlatformFailed => new StatsPlatformFailed(StatsFailure.Incomplete);

function record(value: unknown): Record<string, unknown> {
    if (!isRecord(value)) {
        throw incomplete();
    }
    return value;
}

function list(value: unknown): unknown[] {
    if (!Array.isArray(value)) {
        throw incomplete();
    }
    return value;
}

function text(value: unknown): string {
    if (typeof value !== 'string' || value === '') {
        throw incomplete();
    }
    return value;
}

function failureOf(status: number, code: unknown): StatsFailure {
    if (typeof code === 'number' && LIMIT_CODES.includes(code)) {
        return StatsFailure.Limit;
    }
    if (status === 429) {
        return StatsFailure.Limit;
    }
    if (status === 401 || status === 403 || (typeof code === 'number' && REFUSED_CODES.includes(code))) {
        return StatsFailure.Refused;
    }
    return StatsFailure.Incomplete;
}

function parsed(body: string): unknown {
    try {
        return JSON.parse(body) as unknown;
    } catch {
        return null;
    }
}

export class InstagramPlatform implements TokenPlatform {
    constructor(private readonly base: string) {}

    async check(token: string): Promise<void> {
        await this.call('/me?fields=user_id', token);
    }

    async renew(token: string, signal: AbortSignal): Promise<{ token: string; lastsMs: number }> {
        const answer = await this.call(
            `/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`,
            token,
            signal,
        );
        const seconds = answer['expires_in'];
        if (typeof seconds !== 'number' || !(seconds > 0)) {
            throw incomplete();
        }
        return { token: text(answer['access_token']), lastsMs: seconds * 1000 };
    }

    async posts(token: string, { signal }: FetchContext): Promise<FetchedPost[]> {
        const posts: FetchedPost[] = [];
        const cursors = new Set<string>();
        let after: string | null = null;
        do {
            const query: string = after === null ? '' : `&after=${encodeURIComponent(after)}`;
            const answer: Record<string, unknown> = await this.call(
                `/me/media?fields=id,media_type,media_product_type,caption,timestamp&limit=${String(PAGE)}${query}`,
                token,
                signal,
            );
            const media = list(answer['data']).map(record);
            for (let start = 0; start < media.length; start += AT_ONCE) {
                posts.push(...(await Promise.all(media.slice(start, start + AT_ONCE).map((entry) => this.post(entry, token, signal)))));
            }
            const paging = isRecord(answer['paging']) ? answer['paging'] : null;
            after = paging?.['next'] === undefined ? null : text(record(paging['cursors'])['after']);
            if (after !== null && (cursors.has(after) || posts.length > STATS_ROWS_MAX)) {
                throw incomplete();
            }
            if (after !== null) {
                cursors.add(after);
            }
        } while (after !== null);
        return posts;
    }

    private async post(media: Record<string, unknown>, token: string, signal: AbortSignal): Promise<FetchedPost> {
        const id = text(media['id']);
        const isVideo = media['media_product_type'] === 'REELS' || media['media_type'] === 'VIDEO';
        const at = Date.parse(text(media['timestamp']));
        if (Number.isNaN(at)) {
            throw incomplete();
        }
        return {
            id,
            publishedAt: Instant.ofEpochMs(at),
            caption: typeof media['caption'] === 'string' ? media['caption'] : null,
            isVideo,
            metrics: isVideo ? await this.figures(id, token, signal) : {},
        };
    }

    private async figures(id: string, token: string, signal: AbortSignal): Promise<MetricValues> {
        const values: MetricValues = { follows: null };
        for (const [, key] of METRICS) {
            values[key] = null;
        }
        const names = METRICS.map(([name]) => name).join(',');
        let answer: Record<string, unknown>;
        try {
            answer = await this.call(`/${encodeURIComponent(id)}/insights?metric=${names}`, token, signal);
        } catch (error) {
            if (error instanceof NoFigures) {
                return values;
            }
            throw error;
        }
        for (const entry of list(answer['data']).map(record)) {
            const key = METRICS.find(([name]) => name === entry['name'])?.[1];
            const first: unknown = Array.isArray(entry['values']) ? entry['values'][0] : entry['total_value'];
            const value = isRecord(first) ? first['value'] : undefined;
            if (key !== undefined && typeof value === 'number' && Number.isFinite(value) && value >= 0) {
                values[key] = value;
            }
        }
        return values;
    }

    private async call(path: string, token: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
        let status: number;
        let body: string | null;
        try {
            const response = await InstagramRequest.get(`${this.base}${path}`, token, signal);
            status = response.status;
            body = await boundedAnswer(response, ANSWER_MAX_BYTES);
        } catch {
            throw new StatsPlatformFailed(StatsFailure.Offline);
        }
        const answer = body === null ? null : parsed(body);
        if (status === 200) {
            return record(answer);
        }
        const error = isRecord(answer) && isRecord(answer['error']) ? answer['error'] : {};
        if (status === 400 && error['code'] === NO_FIGURES_CODE && path.includes('/insights')) {
            throw new NoFigures();
        }
        throw new StatsPlatformFailed(failureOf(status, error['code']));
    }
}
