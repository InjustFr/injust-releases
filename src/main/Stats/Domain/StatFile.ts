import type { Day } from '../../Shared/Domain/Day';
import { AmbiguousStatDates } from './Exception/AmbiguousStatDates';
import { StatsFileTooLarge } from './Exception/StatsFileTooLarge';
import { UnreadableReason, UnreadableStatsFile } from './Exception/UnreadableStatsFile';
import { FormatDetector } from './FormatDetector';
import { ColumnKey, type ColumnIndex } from './HeaderAliases';
import { Metrics, type MetricKey, type MetricValues } from './Metrics';
import { StatFormat, StatFormats } from './StatFormat';
import { StatPeriods, type StatPeriod } from './StatPeriod';
import type { SongHint, StatRecord } from './StatRecord';
import type { StatSource } from './StatSource';
import { STAT_KEY_MAX, STAT_LABEL_MAX, STATS_ROWS_MAX } from './StatLimits';
import { StatText, type Delimiter } from './StatText';
import { StatValues, type ReadValue, type WallClock } from './StatValues';
import { TitleKey } from './TitleKey';

export const ARTIST_KEY = 'artist';
export const SONG_TIMELINE_KEY = 'song';

const INSTAGRAM_RANGE = /([A-Z][a-z]{2})-(\d{2})-(\d{4})_([A-Z][a-z]{2})-(\d{2})-(\d{4})/u;
const ISO_IN_NAME = /(\d{4})-(\d{2})-(\d{2})/gu;
const TIKTOK_VIDEO = /\/video\/(\d+)/u;

type Row = readonly string[];

const clip = (text: string, max: number): string | null => {
    const trimmed = text.replace(/\s+/gu, ' ').trim();
    if (trimmed === '') {
        return null;
    }
    const points = Array.from(trimmed);
    return points.length <= max ? trimmed : points.slice(0, max).join('').trim();
};

const stamp = (clock: WallClock): string => (clock.time === null ? clock.day.toString() : `${clock.day.toString()} ${clock.time}`);

const latest = (days: readonly Day[]): Day | null =>
    days.reduce<Day | null>((best, day) => (best === null || day.isAfter(best) ? day : best), null);

class Reader {
    unreadable = 0;

    constructor(
        private readonly columns: ColumnIndex,
        readonly decimalComma: boolean,
    ) {}

    has(key: ColumnKey): boolean {
        return this.columns.has(key);
    }

    text(row: Row, ...keys: ColumnKey[]): string {
        for (const key of keys) {
            const index = this.columns.get(key);
            if (index !== undefined) {
                return (row[index] ?? '').trim();
            }
        }
        return '';
    }

    integer(row: Row, key: ColumnKey): number | null {
        return this.count(this.has(key) ? StatValues.integer(this.text(row, key)) : { value: null, unreadable: false });
    }

    decimal(row: Row, key: ColumnKey): number | null {
        return this.count(this.has(key) ? StatValues.decimal(this.text(row, key), this.decimalComma) : { value: null, unreadable: false });
    }

    metrics(row: Row, map: readonly [MetricKey, ColumnKey, 'integer' | 'decimal'][]): MetricValues {
        const values: MetricValues = {};
        for (const [metric, column, type] of map) {
            if (this.has(column)) {
                values[metric] = type === 'integer' ? this.integer(row, column) : this.decimal(row, column);
            }
        }
        return values;
    }

    private count(read: ReadValue): number | null {
        if (read.unreadable) {
            this.unreadable += 1;
        }
        return read.value;
    }
}

function monthDay(month: string, day: string, year: string): Day | null {
    return StatValues.named(`${month} ${day}, ${year}`);
}

export class StatFile {
    private constructor(
        readonly name: string,
        readonly format: StatFormat,
        readonly delimiter: Delimiter,
        readonly dayFirst: boolean,
        readonly unreadableValues: number,
        readonly records: readonly StatRecord[],
        readonly asOf: Day,
        readonly period: StatPeriod | null,
        readonly rowCount: number,
    ) {}

    static parse(name: string, text: string, today: Day, rowsMax: number = STATS_ROWS_MAX): StatFile {
        if (text.replace(/^\uFEFF/u, '').trim() === '') {
            throw new UnreadableStatsFile(name, UnreadableReason.Empty);
        }
        const delimiter = StatText.delimiter(text);
        const table = StatText.rows(text.replace(/^\uFEFF/u, ''), delimiter, rowsMax + 1);
        if (table.overflow) {
            throw new StatsFileTooLarge(name);
        }
        if (table.unterminated) {
            throw new UnreadableStatsFile(name, UnreadableReason.Malformed);
        }
        const [headers, ...rows] = table.rows;
        if (headers === undefined || headers.every((header) => header.trim() === '')) {
            throw new UnreadableStatsFile(name, UnreadableReason.NoHeader);
        }
        const detected = FormatDetector.detect(headers);
        const reader = new Reader(detected.columns, delimiter === ';');
        const parsed = PARSERS[detected.format]({ name, rows, reader, today });
        return new StatFile(
            name,
            detected.format,
            delimiter,
            parsed.dayFirst,
            reader.unreadable,
            parsed.records,
            parsed.asOf,
            StatFormats.hasPeriod(detected.format) ? StatPeriods.fromFileName(name) : null,
            rows.length,
        );
    }

    static songHintOf(name: string): string {
        return name
            .replace(/\.(csv|txt)$/iu, '')
            .replace(/\s*\(\d+\)$/u, '')
            .replace(/[-_ ](timeline|streams)$/iu, '')
            .trim();
    }

    needsSong(): boolean {
        return this.format === StatFormat.SpotifySongTimeline;
    }

    source(): StatSource {
        return StatFormats.sourceOf(this.format);
    }
}

interface ParseInput {
    readonly name: string;
    readonly rows: readonly Row[];
    readonly reader: Reader;
    readonly today: Day;
}

interface Parsed {
    readonly records: StatRecord[];
    readonly asOf: Day;
    readonly dayFirst: boolean;
}

const record = (
    format: StatFormat,
    externalKey: string,
    day: Day | null,
    metrics: MetricValues,
    extra: Partial<Pick<StatRecord, 'publishedAt' | 'label' | 'isVideo'>> & { songHint?: SongHint | null } = {},
): StatRecord => ({
    source: StatFormats.sourceOf(format),
    grain: StatFormats.grainOf(format),
    externalKey,
    day,
    publishedAt: extra.publishedAt ?? null,
    label: extra.label ?? null,
    isVideo: extra.isVideo ?? false,
    songHint: extra.songHint ?? null,
    metrics: Metrics.of(metrics),
});

function daily(
    format: StatFormat,
    input: ParseInput,
    map: readonly [MetricKey, ColumnKey, 'integer' | 'decimal'][],
    yearless: boolean,
): Parsed {
    const { reader, today } = input;
    const records: StatRecord[] = [];
    const seen = new Set<string>();
    for (const row of input.rows) {
        const raw = reader.text(row, ColumnKey.Date);
        const day = yearless ? StatValues.yearless(raw, today) : StatValues.iso(raw);
        if (day === null) {
            reader.unreadable += 1;
            continue;
        }
        if (seen.has(day.toString())) {
            continue;
        }
        seen.add(day.toString());
        const key = format === StatFormat.SpotifySongTimeline ? SONG_TIMELINE_KEY : ARTIST_KEY;
        records.push(record(format, key, day, reader.metrics(row, map)));
    }
    return { records, asOf: latest(records.flatMap((entry) => (entry.day === null ? [] : [entry.day]))) ?? today, dayFirst: false };
}

function asOfInName(name: string, today: Day): Day {
    const found = [...name.matchAll(ISO_IN_NAME)].map((match) => StatValues.iso(`${match[1] ?? ''}-${match[2] ?? ''}-${match[3] ?? ''}`));
    return found.filter((day): day is Day => day !== null).at(-1) ?? today;
}

function songs(input: ParseInput): Parsed {
    const { reader } = input;
    const records: StatRecord[] = [];
    const seen = new Set<string>();
    for (const row of input.rows) {
        const title = reader.text(row, ColumnKey.Song, ColumnKey.Description);
        if (title === '') {
            reader.unreadable += 1;
            continue;
        }
        const releaseDate = StatValues.iso(reader.text(row, ColumnKey.ReleaseDate));
        const externalKey = Array.from(`${TitleKey.key(title)}|${releaseDate?.toString() ?? ''}`)
            .slice(0, STAT_KEY_MAX)
            .join('');
        if (seen.has(externalKey)) {
            continue;
        }
        seen.add(externalKey);
        records.push(
            record(
                StatFormat.SpotifySongs,
                externalKey,
                null,
                reader.metrics(row, [
                    ['streams', ColumnKey.Streams, 'integer'],
                    ['listeners', ColumnKey.Listeners, 'integer'],
                    ['saves', ColumnKey.Saves, 'integer'],
                ]),
                { label: clip(title, STAT_LABEL_MAX), songHint: { title, releaseDate } },
            ),
        );
    }
    return { records, asOf: asOfInName(input.name, input.today), dayFirst: false };
}

function metaOrder(input: ParseInput): boolean {
    let monthFirst = false;
    let dayFirst = false;
    for (const row of input.rows) {
        const parts = StatValues.metaParts(input.reader.text(row, ColumnKey.PublishTime));
        if (parts === null) {
            continue;
        }
        monthFirst ||= parts.second > 12;
        dayFirst ||= parts.first > 12;
    }
    if (monthFirst && dayFirst) {
        throw new AmbiguousStatDates(input.name);
    }
    return dayFirst || (!monthFirst && input.reader.decimalComma);
}

function instagram(input: ParseInput): Parsed {
    const { reader } = input;
    const dayFirst = metaOrder(input);
    const records: StatRecord[] = [];
    const seen = new Set<string>();
    for (const row of input.rows) {
        const id = reader.text(row, ColumnKey.PostId);
        const raw = reader.text(row, ColumnKey.PublishTime);
        const parts = StatValues.metaParts(raw);
        const clock = parts === null ? StatValues.wallClock(raw) : StatValues.meta(parts, dayFirst);
        if (id === '' || clock === null) {
            reader.unreadable += 1;
            continue;
        }
        const externalKey = Array.from(id).slice(0, STAT_KEY_MAX).join('');
        if (seen.has(externalKey)) {
            continue;
        }
        seen.add(externalKey);
        const type = reader.text(row, ColumnKey.PostType).toLowerCase();
        const duration = reader.decimal(row, ColumnKey.Duration);
        const isVideo = /reel|video|vid[eé]o/u.test(type) || (duration ?? 0) > 0;
        const values = reader.metrics(row, [
            ['views', ColumnKey.Views, 'integer'],
            ['reach', ColumnKey.Reach, 'integer'],
            ['likes', ColumnKey.Likes, 'integer'],
            ['comments', ColumnKey.Comments, 'integer'],
            ['shares', ColumnKey.Shares, 'integer'],
            ['saves', ColumnKey.Saves, 'integer'],
            ['follows', ColumnKey.Follows, 'integer'],
            ['impressions', ColumnKey.Impressions, 'integer'],
        ]);
        if (!reader.has(ColumnKey.Views) && reader.has(ColumnKey.Plays)) {
            const plays = reader.integer(row, ColumnKey.Plays);
            values.views = isVideo ? plays : null;
        }
        if (reader.has(ColumnKey.Duration)) {
            values.duration_seconds = duration;
        }
        records.push(
            record(StatFormat.InstagramPosts, externalKey, clock.day, values, {
                publishedAt: stamp(clock),
                label: clip(reader.text(row, ColumnKey.Description), STAT_LABEL_MAX),
                isVideo,
            }),
        );
    }
    const range = INSTAGRAM_RANGE.exec(input.name);
    const named = range === null ? null : monthDay(range[4] ?? '', range[5] ?? '', range[6] ?? '');
    const days = records.flatMap((entry) => (entry.day === null ? [] : [entry.day]));
    return { records, asOf: named ?? latest(days) ?? input.today, dayFirst };
}

function tiktokContent(input: ParseInput): Parsed {
    const { reader, today } = input;
    const records: StatRecord[] = [];
    const seen = new Set<string>();
    const exported = input.rows
        .map((row) => StatValues.yearless(reader.text(row, ColumnKey.Time), today))
        .find((day): day is Day => day !== null);
    const reference = exported ?? today;
    for (const row of input.rows) {
        const link = reader.text(row, ColumnKey.VideoLink);
        const day = StatValues.yearless(reader.text(row, ColumnKey.PostTime, ColumnKey.PublishTime), reference);
        if (link === '' || day === null) {
            reader.unreadable += 1;
            continue;
        }
        const externalKey = Array.from(TIKTOK_VIDEO.exec(link)?.[1] ?? link)
            .slice(0, STAT_KEY_MAX)
            .join('');
        if (seen.has(externalKey)) {
            continue;
        }
        seen.add(externalKey);
        records.push(
            record(
                StatFormat.TikTokContent,
                externalKey,
                day,
                reader.metrics(row, [
                    ['views', ColumnKey.TotalViews, 'integer'],
                    ['likes', ColumnKey.Likes, 'integer'],
                    ['comments', ColumnKey.Comments, 'integer'],
                    ['shares', ColumnKey.Shares, 'integer'],
                ]),
                { publishedAt: day.toString(), label: clip(reader.text(row, ColumnKey.VideoTitle), STAT_LABEL_MAX), isVideo: true },
            ),
        );
    }
    return { records, asOf: reference, dayFirst: false };
}

function youtube(input: ParseInput): Parsed {
    const { reader } = input;
    const records: StatRecord[] = [];
    const seen = new Set<string>();
    for (const row of input.rows) {
        const id = reader.text(row, ColumnKey.Content);
        if (id === '' || id.toLowerCase() === 'total') {
            continue;
        }
        const day = StatValues.named(reader.text(row, ColumnKey.VideoPublishTime));
        if (day === null) {
            reader.unreadable += 1;
            continue;
        }
        const externalKey = Array.from(id).slice(0, STAT_KEY_MAX).join('');
        if (seen.has(externalKey)) {
            continue;
        }
        seen.add(externalKey);
        const values = reader.metrics(row, [
            ['views', ColumnKey.Views, 'integer'],
            ['likes', ColumnKey.Likes, 'integer'],
            ['comments', ColumnKey.Comments, 'integer'],
            ['shares', ColumnKey.Shares, 'integer'],
            ['impressions', ColumnKey.Impressions, 'integer'],
            ['watch_hours', ColumnKey.WatchHours, 'decimal'],
            ['duration_seconds', ColumnKey.Duration, 'decimal'],
        ]);
        if (reader.has(ColumnKey.Subscribers) || reader.has(ColumnKey.Followers)) {
            values.subscribers = reader.integer(row, reader.has(ColumnKey.Subscribers) ? ColumnKey.Subscribers : ColumnKey.Followers);
        }
        records.push(
            record(StatFormat.YoutubeTable, externalKey, day, values, {
                publishedAt: day.toString(),
                label: clip(reader.text(row, ColumnKey.VideoTitle), STAT_LABEL_MAX),
                isVideo: true,
            }),
        );
    }
    return { records, asOf: input.today, dayFirst: false };
}

const PARSERS: Readonly<Record<StatFormat, (input: ParseInput) => Parsed>> = {
    [StatFormat.SpotifyAudience]: (input) =>
        daily(
            StatFormat.SpotifyAudience,
            input,
            [
                ['listeners', ColumnKey.Listeners, 'integer'],
                ['monthly_listeners', ColumnKey.MonthlyListeners, 'integer'],
                ['streams', ColumnKey.Streams, 'integer'],
                ['playlist_adds', ColumnKey.PlaylistAdds, 'integer'],
                ['saves', ColumnKey.Saves, 'integer'],
                ['followers', ColumnKey.Followers, 'integer'],
            ],
            false,
        ),
    [StatFormat.SpotifySongs]: songs,
    [StatFormat.SpotifySongTimeline]: (input) =>
        daily(StatFormat.SpotifySongTimeline, input, [['streams', ColumnKey.Streams, 'integer']], false),
    [StatFormat.InstagramPosts]: instagram,
    [StatFormat.InstagramFetched]: instagram,
    [StatFormat.TikTokContent]: tiktokContent,
    [StatFormat.TikTokOverview]: (input) =>
        daily(
            StatFormat.TikTokOverview,
            input,
            [
                ['views', ColumnKey.VideoViews, 'integer'],
                ['profile_views', ColumnKey.ProfileViews, 'integer'],
                ['likes', ColumnKey.Likes, 'integer'],
                ['comments', ColumnKey.Comments, 'integer'],
                ['shares', ColumnKey.Shares, 'integer'],
            ],
            true,
        ),
    [StatFormat.TiktokFetched]: tiktokContent,
    [StatFormat.YoutubeTable]: youtube,
    [StatFormat.YoutubeFetched]: youtube,
};
