import { describe, expect, it } from 'vitest';
import { fileSource, isFetchedFormat } from './platforms';

describe('stats file formats', () => {
    it('names the platform of each format and tells fetched ones apart', () => {
        const formats = ['ig_posts', 'ig_fetched', 'tt_content', 'tt_fetched', 'yt_table', 'yt_fetched'];
        expect(formats.map((format) => [fileSource(format), isFetchedFormat(format)])).toEqual([
            ['instagram', false],
            ['instagram', true],
            ['tiktok', false],
            ['tiktok', true],
            ['youtube_shorts', false],
            ['youtube_shorts', true],
        ]);
    });
});
