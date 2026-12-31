import { createHash } from 'node:crypto';
import { Instant } from '../../../Shared/Domain/Instant';
import { boundedAnswer } from '../../../Shared/Infrastructure/Http/BoundedAnswer';
import { SignInFailed, type SignInClient, type SignInProvider, type SignInRequest } from '../../Application/SignIn';
import type { FetchContext, FetchedPost, StatsPlatform } from '../../Application/StatsPlatform';
import { StatsPlatformFailed } from '../../Domain/Exception/StatsPlatformFailed';
import { SignInFailure } from '../../Domain/SignInFailure';
import { StatsFailure } from '../../Domain/StatsFailure';
import { STATS_ROWS_MAX } from '../../Domain/StatLimits';
import { incomplete, isRecord, list, parsed, record, text } from './PlatformAnswer';
import { TiktokRequest } from './TiktokRequest';

export interface TiktokAddresses {
    readonly consent: string;
    readonly api: string;
}

interface Secret {
    readonly clientKey: string;
    readonly clientSecret: string;
    readonly refreshToken: string;
}

const ANSWER_MAX_BYTES = 4 * 1024 * 1024;
const PAGE = 20;
const SCOPE = 'video.list';
const FIELDS = 'id,title,video_description,create_time,duration,view_count,like_count,comment_count,share_count';
const CLIENT_ERRORS = ['invalid_client', 'unauthorized_client'];
const REFUSED_ERRORS = ['invalid_grant', ...CLIENT_ERRORS, 'access_token_invalid', 'scope_not_authorized', 'scope_permission_missed'];
const LIMIT_ERROR = 'rate_limit_exceeded';

function errorOf(answer: unknown): string | null {
    const error = isRecord(answer) ? answer['error'] : undefined;
    const code = isRecord(error) ? error['code'] : error;
    return typeof code === 'string' && code !== '' && code !== 'ok' ? code : null;
}

function failureOf(status: number, error: string | null): StatsPlatformFailed {
    if (status === 429 || error === LIMIT_ERROR) {
        return new StatsPlatformFailed(StatsFailure.Limit);
    }
    return status === 401 || (error !== null && REFUSED_ERRORS.includes(error))
        ? new StatsPlatformFailed(StatsFailure.Refused)
        : incomplete();
}

function secretOf(value: string): Secret | null {
    const secret = parsed(value);
    if (!isRecord(secret)) {
        return null;
    }
    const { clientKey, clientSecret, refreshToken } = secret;
    return typeof clientKey === 'string' && typeof clientSecret === 'string' && typeof refreshToken === 'string'
        ? { clientKey, clientSecret, refreshToken }
        : null;
}

const count = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null);

function postOf(item: Record<string, unknown>): FetchedPost {
    const seconds = item['create_time'];
    if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
        throw incomplete();
    }
    const description = item['video_description'];
    const title = item['title'];
    return {
        id: text(item['id']),
        publishedAt: Instant.ofEpochMs(seconds * 1000),
        caption: typeof description === 'string' && description !== '' ? description : typeof title === 'string' ? title : '',
        isVideo: true,
        metrics: {
            views: count(item['view_count']),
            likes: count(item['like_count']),
            comments: count(item['comment_count']),
            shares: count(item['share_count']),
            duration_seconds: count(item['duration']),
        },
    };
}

export class TiktokPlatform implements StatsPlatform, SignInProvider {
    constructor(private readonly addresses: TiktokAddresses) {}

    consentUrl({ client, redirectUri, state, verifier }: SignInRequest): string {
        const query = new URLSearchParams({
            client_key: client.id,
            redirect_uri: redirectUri,
            response_type: 'code',
            scope: SCOPE,
            state,
            code_challenge: createHash('sha256').update(verifier).digest('hex'),
            code_challenge_method: 'S256',
        });
        return `${this.addresses.consent}?${query.toString()}`;
    }

    clientOf(value: string): SignInClient | null {
        const secret = secretOf(value);
        return secret === null ? null : { id: secret.clientKey, secret: secret.clientSecret };
    }

    async complete({ client, redirectUri, verifier }: SignInRequest, code: string, signal: AbortSignal): Promise<string> {
        try {
            const { status, answer } = await this.token(
                {
                    client_key: client.id,
                    client_secret: client.secret,
                    grant_type: 'authorization_code',
                    code,
                    redirect_uri: redirectUri,
                    code_verifier: verifier,
                },
                signal,
            );
            const error = errorOf(answer);
            if (status !== 200 || error !== null) {
                throw new SignInFailed(error !== null && CLIENT_ERRORS.includes(error) ? SignInFailure.Client : SignInFailure.Unreachable);
            }
            const tokens = record(answer);
            if (!text(tokens['scope']).split(',').includes(SCOPE)) {
                throw new SignInFailed(SignInFailure.Permission);
            }
            const refreshToken = text(tokens['refresh_token']);
            return JSON.stringify({ clientKey: client.id, clientSecret: client.secret, refreshToken } satisfies Secret);
        } catch (error) {
            throw error instanceof SignInFailed ? error : new SignInFailed(SignInFailure.Unreachable);
        }
    }

    async posts(value: string, { signal, keep }: FetchContext): Promise<FetchedPost[]> {
        const access = await this.access(value, signal, keep);
        const url = `${this.addresses.api}/video/list/?fields=${FIELDS}`;
        const posts = new Map<string, FetchedPost>();
        const cursors = new Set<number>();
        let cursor: number | null = null;
        do {
            const { status, answer }: { status: number; answer: unknown } = await this.answer(
                TiktokRequest.list(url, access, { max_count: PAGE, ...(cursor === null ? {} : { cursor }) }, signal),
            );
            const error = errorOf(answer);
            if (status !== 200 || error !== null) {
                throw failureOf(status, error);
            }
            const data = record(record(answer)['data']);
            for (const post of list(data['videos']).map((item) => postOf(record(item)))) {
                posts.set(post.id, post);
            }
            if (data['has_more'] === false) {
                cursor = null;
            } else {
                const next = data['cursor'];
                if (data['has_more'] !== true || typeof next !== 'number' || cursors.has(next) || posts.size > STATS_ROWS_MAX) {
                    throw incomplete();
                }
                cursors.add(next);
                cursor = next;
            }
        } while (cursor !== null);
        return [...posts.values()];
    }

    private async access(value: string, signal: AbortSignal, keep: (secret: string) => Promise<void>): Promise<string> {
        const secret = secretOf(value);
        if (secret === null) {
            throw new StatsPlatformFailed(StatsFailure.Refused);
        }
        const { status, answer } = await this.token(
            {
                client_key: secret.clientKey,
                client_secret: secret.clientSecret,
                grant_type: 'refresh_token',
                refresh_token: secret.refreshToken,
            },
            signal,
        );
        const error = errorOf(answer);
        if (status !== 200 || error !== null) {
            throw failureOf(status, error);
        }
        const tokens = record(answer);
        const renewed = tokens['refresh_token'];
        if (typeof renewed === 'string' && renewed !== '' && renewed !== secret.refreshToken) {
            await keep(JSON.stringify({ ...secret, refreshToken: renewed } satisfies Secret));
        }
        return text(tokens['access_token']);
    }

    private token(form: Readonly<Record<string, string>>, signal: AbortSignal): Promise<{ status: number; answer: unknown }> {
        return this.answer(TiktokRequest.token(`${this.addresses.api}/oauth/token/`, form, signal));
    }

    private async answer(request: Promise<Response>): Promise<{ status: number; answer: unknown }> {
        try {
            const response = await request;
            const body = await boundedAnswer(response, ANSWER_MAX_BYTES);
            return { status: response.status, answer: body === null ? null : parsed(body) };
        } catch {
            throw new StatsPlatformFailed(StatsFailure.Offline);
        }
    }
}
