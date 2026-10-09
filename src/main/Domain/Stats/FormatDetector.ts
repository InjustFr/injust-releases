import { MissingStatsColumn } from './Exception/MissingStatsColumn';
import { StatsFileNotImported } from './Exception/StatsFileNotImported';
import { UnknownStatsFile } from './Exception/UnknownStatsFile';
import { ColumnKey, HeaderAliases, type ColumnIndex } from './HeaderAliases';
import { RefusedStatFile, StatFormat } from './StatFormat';

type Requirement = ColumnKey | readonly ColumnKey[];

interface Signature<T> {
    readonly id: T;
    readonly required: readonly Requirement[];
    readonly absent?: readonly ColumnKey[];
    readonly only?: boolean;
}

const REFUSED: readonly Signature<RefusedStatFile>[] = [
    { id: RefusedStatFile.Playlists, required: [ColumnKey.Title, ColumnKey.Author, ColumnKey.Streams, ColumnKey.DateAdded] },
    { id: RefusedStatFile.Facebook, required: [ColumnKey.PostId, [ColumnKey.PageId, ColumnKey.PageName]] },
    { id: RefusedStatFile.Chart, required: [ColumnKey.Date, ColumnKey.Content, ColumnKey.Views] },
    { id: RefusedStatFile.Totals, required: [ColumnKey.Date, ColumnKey.Views], only: true },
];

const FORMATS: readonly Signature<StatFormat>[] = [
    {
        id: StatFormat.SpotifyAudience,
        required: [ColumnKey.Date, ColumnKey.Listeners, ColumnKey.Streams, ColumnKey.Followers],
    },
    { id: StatFormat.SpotifySongs, required: [[ColumnKey.Song, ColumnKey.Description], ColumnKey.Streams, ColumnKey.ReleaseDate] },
    {
        id: StatFormat.SpotifySongTimeline,
        required: [ColumnKey.Date, ColumnKey.Streams],
        absent: [ColumnKey.Song, ColumnKey.Description, ColumnKey.Followers, ColumnKey.Content],
    },
    {
        id: StatFormat.InstagramPosts,
        required: [ColumnKey.PostId, ColumnKey.PublishTime, ColumnKey.PostType, [ColumnKey.Views, ColumnKey.Plays, ColumnKey.Impressions]],
    },
    { id: StatFormat.TikTokContent, required: [ColumnKey.VideoLink, [ColumnKey.PostTime, ColumnKey.PublishTime], ColumnKey.TotalViews] },
    { id: StatFormat.TikTokOverview, required: [ColumnKey.Date, ColumnKey.VideoViews, ColumnKey.ProfileViews] },
    { id: StatFormat.YoutubeTable, required: [ColumnKey.Content, ColumnKey.VideoPublishTime, ColumnKey.Views] },
];

const alternatives = (requirement: Requirement): readonly ColumnKey[] => (typeof requirement === 'string' ? [requirement] : requirement);

const present = (requirement: Requirement, index: ColumnIndex): boolean => alternatives(requirement).some((key) => index.has(key));

function matches<T>(signature: Signature<T>, index: ColumnIndex): boolean {
    if (!signature.required.every((requirement) => present(requirement, index))) {
        return false;
    }
    if ((signature.absent ?? []).some((key) => index.has(key))) {
        return false;
    }
    return signature.only !== true || index.size === signature.required.length;
}

export interface DetectedFormat {
    readonly format: StatFormat;
    readonly columns: ColumnIndex;
}

export const FormatDetector = {
    detect(headers: readonly string[]): DetectedFormat {
        const columns = HeaderAliases.index(headers);
        const refused = REFUSED.find((signature) => matches(signature, columns));
        if (refused !== undefined) {
            throw new StatsFileNotImported(refused.id);
        }
        const found = FORMATS.find((signature) => matches(signature, columns));
        if (found !== undefined) {
            return { format: found.id, columns };
        }
        let closest: { missing: Requirement; found: number } | null = null;
        for (const signature of FORMATS) {
            const missing = signature.required.filter((requirement) => !present(requirement, columns));
            const found = signature.required.length - missing.length;
            const first = missing[0];
            if (first !== undefined && found >= 2 && (closest === null || found > closest.found)) {
                closest = { missing: first, found };
            }
        }
        if (closest !== null) {
            throw new MissingStatsColumn(HeaderAliases.label(alternatives(closest.missing)[0] ?? ColumnKey.Date));
        }
        throw new UnknownStatsFile(headers.map((header) => header.replace(/^\uFEFF/u, '').trim()).filter((header) => header !== ''));
    },
};
