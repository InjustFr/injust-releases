import { createHash } from 'node:crypto';
import { Instant } from '../../../Shared/Domain/Instant';
import { boundedAnswer } from '../../../Shared/Infrastructure/Http/BoundedAnswer';
import { SignInFailed, type SignInClient, type SignInProvider, type SignInRequest } from '../../Application/SignIn';
import type { FetchContext, FetchedPost, StatsPlatform } from '../../Application/StatsPlatform';
import { StatsPlatformFailed } from '../../Domain/Exception/StatsPlatformFailed';
import type { MetricValues } from '../../Domain/Metrics';
import { SignInFailure } from '../../Domain/SignInFailure';
import { StatsFailure } from '../../Domain/StatsFailure';
import { STATS_ROWS_MAX } from '../../Domain/StatLimits';
import { GoogleRequest } from './GoogleRequest';

export interface GoogleAddresses {
    readonly consent: string;
    readonly token: string;
    readonly data: string;
    readonly analytics: string;
}

interface Secret {
    readonly clientId: string;
    readonly clientSecret: string;
    readonly refreshToken: string;
}

const ANSWER_MAX_BYTES = 4 * 1024 * 1024;
const PAGE = 50;
const REPORT_PAGE = 200;
const AT_ONCE = 4;
const SHORT_MAX_SECONDS = 180;
const UNCLASSED_KEPT_MS = 7 * 86_400_000;
const FIRST_REPORT_DAY = '2005-02-14';
const SCOPES = ['https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/yt-analytics.readonly'];
const LIMIT_REASONS = ['quotaExceeded', 'rateLimitExceeded', 'userRateLimitExceeded', 'dailyLimitExceeded', 'RATE_LIMIT_EXCEEDED'];
const OFF_REASONS = ['accessNotConfigured', 'SERVICE_DISABLED'];
const REFUSED_REASONS = ['authError', 'insufficientPermissions', 'ACCESS_TOKEN_SCOPE_INSUFFICIENT'];
const REFUSED_GRANTS = ['invalid_grant', 'invalid_client', 'unauthorized_client', 'deleted_client'];
const REPORT_METRICS = [
    ['views', 'views'],
    ['estimatedMinutesWatched', 'watch_hours'],
    ['likes', 'likes'],
    ['comments', 'comments'],
    ['shares', 'shares'],
    ['subscribersGained', 'subscribers'],
] as const;

interface Video {
    readonly id: string;
    readonly title: string;
    readonly publishedAt: Instant;
    readonly seconds: number;
}

class ApiOff extends StatsPlatformFailed {}

class PlaylistMissing extends StatsPlatformFailed {}

class NoChannel extends StatsPlatformFailed {}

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

function parsed(body: string): unknown {
    try {
        return JSON.parse(body) as unknown;
    } catch {
        return null;
    }
}

function secondsOf(duration: string): number {
    const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/u.exec(duration);
    if (match === null) {
        throw incomplete();
    }
    const [days = 0, hours = 0, minutes = 0, seconds = 0] = match.slice(1).map((part: string | undefined) => Number(part ?? 0));
    return ((days * 24 + hours) * 60 + minutes) * 60 + seconds;
}

function reasonsOf(answer: unknown): unknown[] {
    const error = isRecord(answer) && isRecord(answer['error']) ? answer['error'] : {};
    return [error['errors'], error['details']]
        .flatMap((entries: unknown): unknown[] => (Array.isArray(entries) ? entries : []))
        .map((entry) => (isRecord(entry) ? entry['reason'] : undefined));
}

function failureOf(status: number, reasons: readonly unknown[]): StatsPlatformFailed {
    const among = (known: readonly string[]): boolean => reasons.some((reason) => typeof reason === 'string' && known.includes(reason));
    if (status === 429 || among(LIMIT_REASONS)) {
        return new StatsPlatformFailed(StatsFailure.Limit);
    }
    if (among(OFF_REASONS)) {
        return new ApiOff(StatsFailure.Incomplete);
    }
    return status === 401 || among(REFUSED_REASONS) ? new StatsPlatformFailed(StatsFailure.Refused) : incomplete();
}

function secretOf(value: string): Secret | null {
    const secret = parsed(value);
    if (!isRecord(secret)) {
        return null;
    }
    const { clientId, clientSecret, refreshToken } = secret;
    return typeof clientId === 'string' && typeof clientSecret === 'string' && typeof refreshToken === 'string'
        ? { clientId, clientSecret, refreshToken }
        : null;
}

export class YoutubePlatform implements StatsPlatform, SignInProvider {
    constructor(private readonly addresses: GoogleAddresses) {}

    consentUrl({ client, redirectUri, state, verifier }: SignInRequest): string {
        const query = new URLSearchParams({
            client_id: client.id,
            redirect_uri: redirectUri,
            response_type: 'code',
            scope: SCOPES.join(' '),
            state,
            code_challenge: createHash('sha256').update(verifier).digest('base64url'),
            code_challenge_method: 'S256',
            access_type: 'offline',
            prompt: 'consent',
        });
        return `${this.addresses.consent}?${query.toString()}`;
    }

    clientOf(value: string): SignInClient | null {
        const secret = secretOf(value);
        return secret === null ? null : { id: secret.clientId, secret: secret.clientSecret };
    }

    async complete({ client, redirectUri, verifier, today }: SignInRequest, code: string, signal: AbortSignal): Promise<string> {
        try {
            const { status, answer } = await this.answer(
                GoogleRequest.token(
                    this.addresses.token,
                    {
                        grant_type: 'authorization_code',
                        code,
                        code_verifier: verifier,
                        redirect_uri: redirectUri,
                        client_id: client.id,
                        client_secret: client.secret,
                    },
                    signal,
                ),
            );
            if (status !== 200) {
                const error = isRecord(answer) ? answer['error'] : undefined;
                throw new SignInFailed(
                    error === 'invalid_client' || error === 'unauthorized_client' || error === 'deleted_client'
                        ? SignInFailure.Client
                        : SignInFailure.Unreachable,
                );
            }
            const tokens = record(answer);
            const granted = text(tokens['scope']).split(' ');
            if (!SCOPES.every((scope) => granted.includes(scope))) {
                throw new SignInFailed(SignInFailure.Permission);
            }
            const access = text(tokens['access_token']);
            const refreshToken = text(tokens['refresh_token']);
            if ((await this.channel(access, signal)) === null) {
                throw new SignInFailed(SignInFailure.NoChannel);
            }
            await this.call(this.report({ endDate: today, metrics: 'views' }), access, signal);
            return JSON.stringify({ clientId: client.id, clientSecret: client.secret, refreshToken } satisfies Secret);
        } catch (error) {
            if (error instanceof SignInFailed) {
                throw error;
            }
            if (error instanceof NoChannel) {
                throw new SignInFailed(SignInFailure.NoChannel);
            }
            throw new SignInFailed(error instanceof ApiOff ? SignInFailure.ApiOff : SignInFailure.Unreachable);
        }
    }

    async posts(value: string, { signal, now, today, keep }: FetchContext): Promise<FetchedPost[]> {
        const access = await this.access(value, signal, keep);
        const uploads = await this.channel(access, signal);
        if (uploads === null) {
            throw incomplete();
        }
        const videos = await this.videos(await this.uploaded(uploads, access, signal), access, signal);
        const shorts: { video: Video; classed: boolean }[] = [];
        const candidates = videos.filter((video) => video.seconds > 0 && video.seconds <= SHORT_MAX_SECONDS);
        for (let start = 0; start < candidates.length; start += AT_ONCE) {
            const batch = candidates.slice(start, start + AT_ONCE);
            const classes = await Promise.all(batch.map((video) => this.classOf(video.id, today.toString(), access, signal)));
            batch.forEach((video, index) => {
                const short = classes[index];
                if (short === true) {
                    shorts.push({ video, classed: true });
                } else if (short === null && !video.publishedAt.isBefore(now.plusMs(-UNCLASSED_KEPT_MS))) {
                    shorts.push({ video, classed: false });
                }
            });
        }
        const figures = await this.figures(
            shorts.filter((short) => short.classed).map((short) => short.video.id),
            today.toString(),
            access,
            signal,
        );
        return shorts.map(({ video }) => ({
            id: video.id,
            publishedAt: video.publishedAt,
            caption: video.title,
            isVideo: true,
            metrics: {
                views: null,
                watch_hours: null,
                likes: null,
                comments: null,
                shares: null,
                subscribers: null,
                ...figures.get(video.id),
                duration_seconds: video.seconds,
            },
        }));
    }

    private async access(value: string, signal: AbortSignal, keep: (secret: string) => Promise<void>): Promise<string> {
        const secret = secretOf(value);
        if (secret === null) {
            throw new StatsPlatformFailed(StatsFailure.Refused);
        }
        const { status, answer } = await this.answer(
            GoogleRequest.token(
                this.addresses.token,
                {
                    grant_type: 'refresh_token',
                    refresh_token: secret.refreshToken,
                    client_id: secret.clientId,
                    client_secret: secret.clientSecret,
                },
                signal,
            ),
        );
        if (status !== 200) {
            const error = isRecord(answer) ? answer['error'] : undefined;
            if (typeof error === 'string' && REFUSED_GRANTS.includes(error)) {
                throw new StatsPlatformFailed(StatsFailure.Refused);
            }
            throw failureOf(status, reasonsOf(answer));
        }
        const tokens = record(answer);
        const renewed = tokens['refresh_token'];
        if (typeof renewed === 'string' && renewed !== '' && renewed !== secret.refreshToken) {
            await keep(JSON.stringify({ ...secret, refreshToken: renewed } satisfies Secret));
        }
        return text(tokens['access_token']);
    }

    private async channel(access: string, signal: AbortSignal): Promise<string | null> {
        const answer = await this.call(`${this.addresses.data}/channels?part=contentDetails&mine=true`, access, signal);
        const [first] = answer['items'] === undefined ? [] : list(answer['items']);
        return first === undefined ? null : text(record(record(record(first)['contentDetails'])['relatedPlaylists'])['uploads']);
    }

    private async uploaded(playlist: string, access: string, signal: AbortSignal): Promise<string[]> {
        const ids = new Set<string>();
        const tokens = new Set<string>();
        let page: string | null = null;
        do {
            const query: URLSearchParams = new URLSearchParams({
                part: 'contentDetails',
                playlistId: playlist,
                maxResults: String(PAGE),
                ...(page === null ? {} : { pageToken: page }),
            });
            const answer: Record<string, unknown> | null = await this.call(
                `${this.addresses.data}/playlistItems?${query.toString()}`,
                access,
                signal,
            ).catch((error: unknown) => {
                if (error instanceof PlaylistMissing) {
                    return null;
                }
                throw error;
            });
            if (answer === null) {
                return [];
            }
            for (const item of list(answer['items']).map(record)) {
                ids.add(text(record(item['contentDetails'])['videoId']));
            }
            page = answer['nextPageToken'] === undefined ? null : text(answer['nextPageToken']);
            if (page !== null) {
                if (tokens.has(page) || ids.size > STATS_ROWS_MAX) {
                    throw incomplete();
                }
                tokens.add(page);
            }
        } while (page !== null);
        return [...ids];
    }

    private async videos(ids: readonly string[], access: string, signal: AbortSignal): Promise<Video[]> {
        const videos: Video[] = [];
        for (let start = 0; start < ids.length; start += PAGE) {
            const query = new URLSearchParams({
                part: 'snippet,contentDetails,status',
                id: ids.slice(start, start + PAGE).join(','),
            });
            const answer = await this.call(`${this.addresses.data}/videos?${query.toString()}`, access, signal);
            for (const item of list(answer['items']).map(record)) {
                const snippet = record(item['snippet']);
                if (record(item['status'])['privacyStatus'] !== 'public' || snippet['liveBroadcastContent'] === 'upcoming') {
                    continue;
                }
                const at = Date.parse(text(snippet['publishedAt']));
                if (Number.isNaN(at)) {
                    throw incomplete();
                }
                videos.push({
                    id: text(item['id']),
                    title: typeof snippet['title'] === 'string' ? snippet['title'] : '',
                    publishedAt: Instant.ofEpochMs(at),
                    seconds: secondsOf(text(record(item['contentDetails'])['duration'])),
                });
            }
        }
        return videos;
    }

    private report(query: Readonly<Record<string, string>>): string {
        const params = new URLSearchParams({ ids: 'channel==MINE', startDate: FIRST_REPORT_DAY, ...query });
        return `${this.addresses.analytics}?${params.toString()}`;
    }

    private async rows(url: string, access: string, signal: AbortSignal): Promise<Map<string, unknown>[]> {
        const answer = await this.call(url, access, signal);
        const names = list(answer['columnHeaders']).map((header) => text(record(header)['name']));
        const rows = answer['rows'] === undefined ? [] : list(answer['rows']);
        return rows.map((row) => new Map(list(row).map((value, index) => [names[index] ?? '', value])));
    }

    private async classOf(id: string, endDate: string, access: string, signal: AbortSignal): Promise<boolean | null> {
        const rows = await this.rows(
            this.report({ endDate, metrics: 'views', dimensions: 'day,creatorContentType', filters: `video==${id}`, sort: 'day' }),
            access,
            signal,
        );
        const classes = rows.map((row) => text(row.get('creatorContentType')).toLowerCase()).filter((value) => value !== 'unspecified');
        return classes.length === 0 ? null : classes.includes('shorts');
    }

    private async figures(
        ids: readonly string[],
        endDate: string,
        access: string,
        signal: AbortSignal,
    ): Promise<Map<string, MetricValues>> {
        const figures = new Map<string, MetricValues>();
        for (let start = 0; start < ids.length; start += REPORT_PAGE) {
            const rows = await this.rows(
                this.report({
                    endDate,
                    metrics: REPORT_METRICS.map(([name]) => name).join(','),
                    dimensions: 'video',
                    filters: `video==${ids.slice(start, start + REPORT_PAGE).join(',')}`,
                    sort: '-views',
                    maxResults: String(REPORT_PAGE),
                }),
                access,
                signal,
            );
            for (const row of rows) {
                const values: MetricValues = {};
                for (const [name, key] of REPORT_METRICS) {
                    const value = row.get(name);
                    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
                        values[key] = key === 'watch_hours' ? value / 60 : value;
                    }
                }
                figures.set(text(row.get('video')), values);
            }
        }
        return figures;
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

    private async call(url: string, access: string, signal: AbortSignal): Promise<Record<string, unknown>> {
        const { status, answer } = await this.answer(GoogleRequest.get(url, access, signal));
        if (status === 200) {
            return record(answer);
        }
        const reasons = reasonsOf(answer);
        if (status === 404 && reasons.includes('playlistNotFound')) {
            throw new PlaylistMissing(StatsFailure.Incomplete);
        }
        if (reasons.includes('youtubeSignupRequired')) {
            throw new NoChannel(StatsFailure.Incomplete);
        }
        throw failureOf(status, reasons);
    }
}
