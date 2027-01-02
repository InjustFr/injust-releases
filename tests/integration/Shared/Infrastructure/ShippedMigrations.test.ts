import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MIGRATIONS_DIR = join(import.meta.dirname, '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/migrations');

const SHIPPED: Readonly<Record<string, string>> = {
    '0001_initial_schema.sql': 'd6cfa8221e68cb7688f4cafd4e83e9ebcb20f4da5111c136cad52e06b0d0cc5e',
    '0002_custom_steps_after_new_template_steps.sql': '088524a43f3e48b3195fc056e52b9a67abe4344d45efb041d206b2aa40728883',
    '0003_publishing.sql': '973c9956b716fa1508f8ef78ae98e0345f63fafe544c29b67f7c714d964903a7',
    '0004_task_sharing.sql': '276fdcdb69f47a356fbeeeb1ea62b947c93f0cfcd2a72519a33e6d3d9bd24f00',
    '0005_stats.sql': '2c7a5bc15d9c1be8a635d6c78c45ef336e73b02eace2debd3e0d397219edd0e5',
    '0006_release_sheet.sql': '7c72fe81e007a33abb6eec390ff99f20760a97a48cd17005c28222e4b0e06e3f',
    '0007_footage.sql': 'c486e3dfbdda47d3f10a5a43576233299dcc52190c041641f13eaa52f67c4938',
    '0008_task_targets.sql': '7a01150e1a0ace963e93700defb02c474dff7f7ab479a8560712bada16d6ebac',
    '0009_posts_without_kind.sql': '628ca952de548f0d5e16670eb139bfbd1baece5a7414790416cfa492039502a7',
    '0010_video_steps.sql': '7c0cee991a7a52984fd3c2fd50e42b70c84b2410d1f9cf47bef67fdf030a0f79',
    '0011_shoots.sql': '2b7343b88a68f36bbf7063faa55df4f557d5610535a50ffa88fbcd52d923e1a9',
    '0012_rhythm_history.sql': '7ecb99d5cd5a91df4092fe773b8a137ef1a6e1733ae5e4093fdc338851f88eb4',
    '0013_series.sql': '942d51aa96388f541c8f91b699b70b6cac5dd66a864a21a6b2c30e92a8d19662',
    '0014_drop_features_songs.sql': 'fb19a4d3be44aacc8862d09a729045c676b8b5830000fb3531a0550cd71c992f',
    '0015_blank_posts.sql': 'd0964619a1fb65f111aa65f9c1ddbe94ae31ab91a2346032c21b8f2c170a69b5',
    '0016_shoot_series.sql': 'fbc62a0a37397213a25fb68580dcb4ec6cc57b153ebd87d2b88e1ad8aba42a05',
    '0017_mossydew_links.sql': 'd0c8fa770983470ed51024836f16a0ae8536ea35b781a0b19fa9828d244a87e8',
    '0018_series_videos.sql': '95112fc8f6a82107aeb53a8e6178c07e25e9616d90862dbad4149f317d9df827',
    '0019_stats_connections.sql': 'bc9af7ef3d10a7416bfc513bc0e4578fda3c0b9c7bb86fd81aa9475e38c37551',
    '0020_song_opinions.sql': 'c5449f1e63d213e3adbe4c5cf7388ceaa8471eef082f9f2220a914ccd099b7d1',
};

describe('shipped migrations', () => {
    it.each(Object.entries(SHIPPED))(
        '%s stays byte for byte as shipped: Louis’s database already ran it, so change the schema with a new migration and never edit this hash',
        (file, hash) => {
            expect(
                createHash('sha256')
                    .update(readFileSync(join(MIGRATIONS_DIR, file)))
                    .digest('hex'),
            ).toBe(hash);
        },
    );
});
