import { afterAll, describe, expect, it } from 'vitest';
import { MissingStatsColumn } from '../../../../src/main/Domain/Stats/Exception/MissingStatsColumn';
import { StatsFileNotImported } from '../../../../src/main/Domain/Stats/Exception/StatsFileNotImported';
import { UnknownStatsFile } from '../../../../src/main/Domain/Stats/Exception/UnknownStatsFile';
import { FormatDetector } from '../../../../src/main/Domain/Stats/FormatDetector';
import { HeaderAliases } from '../../../../src/main/Domain/Stats/HeaderAliases';
import { StatText } from '../../../../src/main/Domain/Stats/StatText';
import { SAMPLE, sampleBytes, samplesFingerprint } from '../../../support/StatsFixtures';

const BEFORE = samplesFingerprint();

const headersOf = (name: string): string[] => {
    const { text } = StatText.decode(sampleBytes(name));
    return StatText.rows(text, StatText.delimiter(text)).rows[0] ?? [];
};

const refusal = (headers: readonly string[]): string => {
    try {
        FormatDetector.detect(headers);
    } catch (error) {
        if (error instanceof StatsFileNotImported || error instanceof MissingStatsColumn || error instanceof UnknownStatsFile) {
            return `${error.key} ${JSON.stringify(error.params)}`;
        }
        throw error;
    }
    return 'detected';
};

describe('FormatDetector and HeaderAliases (N3)', () => {
    afterAll(() => {
        expect(samplesFingerprint()).toEqual(BEFORE);
    });

    it.each([
        [SAMPLE.audience, 's4a_audience'],
        [SAMPLE.songs28, 's4a_songs'],
        [SAMPLE.songsAll, 's4a_songs'],
        [SAMPLE.timeline, 's4a_song_timeline'],
        [SAMPLE.instagram, 'ig_posts'],
        [SAMPLE.instagramFr, 'ig_posts'],
        [SAMPLE.instagramLegacy, 'ig_posts'],
        [SAMPLE.tiktokContent, 'tt_content'],
        [SAMPLE.tiktokOverview, 'tt_overview'],
        [SAMPLE.youtubeTable, 'yt_table'],
    ])('detects %s as %s from its header row', (name, format) => {
        expect(FormatDetector.detect(headersOf(name)).format).toBe(format);
    });

    it.each([
        [SAMPLE.playlists, 'stats.not_imported.playlists {}'],
        [SAMPLE.youtubeChart, 'stats.not_imported.chart {}'],
        [SAMPLE.youtubeTotals, 'stats.not_imported.totals {}'],
    ])('recognises %s and does not import it', (name, expected) => {
        expect(refusal(headersOf(name))).toBe(expected);
    });

    it('refuses a Facebook Page export, in French or in English', () => {
        expect(
            refusal([
                'Identifiant de la publication',
                'ID de la Page',
                'Nom de la page',
                'Titre',
                'Durée (s)',
                'Heure de publication',
                'Permalien',
                'Type de publication',
                'Commentaire des données',
                'Date',
                'Vues',
            ]),
        ).toBe('stats.not_imported.facebook {}');
        expect(refusal(['Post ID', 'Page name', 'Publish time', 'Post type', 'Views'])).toBe('stats.not_imported.facebook {}');
    });

    it('lists the columns of a file it does not know, and names the missing column of a known one', () => {
        expect(refusal(['﻿foo', 'bar ', ''])).toBe('stats.unknown_file {"columns":"foo, bar"}');
        expect(refusal(['Post ID', 'Publish time', 'Views'])).toBe('stats.missing_column {"column":"Post type"}');
        expect(refusal(['date', 'streams', 'followers'])).toBe('stats.missing_column {"column":"listeners"}');
    });

    it('normalises header names: byte-order mark, case, accents, units, apostrophes and spaces', () => {
        expect(HeaderAliases.keyOf('J’aime')).toBe('likes');
        expect(HeaderAliases.keyOf("J'aime")).toBe('likes');
        expect(HeaderAliases.keyOf('Durée de visionnage (heures)')).toBe('watch_hours');
        expect(HeaderAliases.keyOf('Watch time (hours)')).toBe('watch_hours');
        expect(HeaderAliases.keyOf('﻿Post  ID')).toBe('post_id');
        expect(HeaderAliases.keyOf('DURÉE (S)')).toBe('duration');
        expect(HeaderAliases.keyOf('Total views')).toBe('total_views');
        expect(HeaderAliases.keyOf('Impressions click-through rate (%)')).toBeNull();
    });

    it('keeps the leftmost column when two map to the same key', () => {
        const index = HeaderAliases.index(['Views', 'Plays', 'Vues']);
        expect(index.get('views')).toBe(0);
    });
});
