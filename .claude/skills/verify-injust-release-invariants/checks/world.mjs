import { mkdirSync, writeFileSync } from 'node:fs';
import { expect } from 'vitest';
import { TestKernel } from '../../../../tests/support/TestKernel';
import { everyTable } from './tables.mjs';
import { ExportTables } from '../../../../src/main/Data/Infrastructure/Persistence/Sqlite/ExportTables';

export function stillBroken(finding, cases) {
    expect(cases.length, `${finding} no longer happens: if the code was fixed, move it out of the known findings`).toBeGreaterThan(0);
    if (process.env.SHOW_KNOWN === '1') {
        console.log(`${finding}\n${cases.join('\n')}`);
    }
}

export function randomFrom(seed) {
    let state = seed >>> 0;
    const next = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let mixed = Math.imul(state ^ (state >>> 15), state | 1);
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
    const int = (low, high) => low + Math.floor(next() * (high - low + 1));
    const pick = (list) => (list.length === 0 ? undefined : list[int(0, list.length - 1)]);
    return { next, int, pick, chance: (odds) => next() < odds };
}

export function rowsOf(app, table) {
    return ExportTables.rows(app.kernel.database, table);
}

export function tablesOf(app) {
    return everyTable(app.kernel.database);
}

const addDays = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const STATUSES = ['todo', 'in_progress', 'done', 'skipped'];
const KINDS = ['teaser_snippet', 'song_story', 'studio_bts', null];
const TEXTS = [
    null,
    'plain',
    'a\nb\tc',
    'Ünï ’« » ',
    '\u{1f600} ‮ ‍',
    '"},{"id":1',
    "O'Brien; DROP TABLE songs",
    '\ud800 lone',
    'nul \u0000 inside',
    '1e999',
    '9007199254740993',
];

export class Player {
    constructor(app, random) {
        this.app = app;
        this.random = random;
        this.names = 0;
        this.files = [];
        this.reads = new Map();
    }

    get today() {
        return this.app.clock.now().toString().slice(0, 10);
    }

    title(word) {
        this.names += 1;
        return `${word} ${String(this.names)} ${this.random.pick(['', 'é', "'", '/', '%'])}`;
    }

    day(low = -60, high = 120) {
        return addDays(this.today, this.random.int(low, high));
    }

    id(table, where = () => true, column = 'id') {
        return this.random.pick(rowsOf(this.app, table).filter(where))?.[column];
    }

    async read(channel) {
        const { writes } = this.app.kernel.database.get('SELECT total_changes() AS writes');
        const at = `${String(writes)} ${this.app.clock.now().toString()}`;
        if (this.reads.get(channel)?.at !== at) {
            this.reads.set(channel, { at, view: await this.app.data(channel, {}) });
        }
        return this.reads.get(channel).view;
    }

    async posts() {
        const view = await this.read('show-publishing');
        return [...view.missed, ...view.posts];
    }

    async post(where = () => true) {
        return this.random.pick((await this.posts()).filter(where));
    }

    async seed() {
        await this.app.data('complete-onboarding', {});
        for (let count = 0; count < 4; count += 1) {
            await this.app.data('create-song', { title: this.title('Song') });
        }
        for (const [type, offset] of [
            ['ep', 75],
            ['single', 20],
        ]) {
            const { id } = await this.app.data('create-release', {
                title: this.title('Release'),
                type,
                releaseOn: addDays(this.today, offset),
                tone: null,
            });
            const songs = rowsOf(this.app, 'songs').slice(0, type === 'ep' ? 4 : 1);
            for (const song of songs) {
                await this.app.invoke('add-track', { releaseId: id, songId: song.id });
            }
        }
        const song = this.id('songs');
        await this.app.data('link-files', { target: { type: 'song', id: song }, paths: this.files, kind: null });
    }

    async next() {
        const { random } = this;
        const song = this.id('songs');
        const release = this.id('releases');
        const stage = this.id('stages');
        const step = this.id('plan_steps');
        const series = this.id('series');
        const clip = this.id('file_links');
        const person = this.id('contributors');
        const text = random.pick(TEXTS);
        const maybeSong = random.chance(0.7) ? (song ?? null) : null;
        const maybeSeries = random.chance(0.5) ? (series ?? null) : null;
        const choices = [
            () => ['create-song', { title: this.title('Song') }],
            () => [
                'edit-song',
                {
                    id: song,
                    title: this.title('Song'),
                    bpm: random.pick([null, 1, 108, 300]),
                    key: null,
                    tuning: text,
                    durationSeconds: random.pick([null, 1, 245]),
                    isrc: null,
                    notes: text,
                },
            ],
            () => ['edit-song-lyrics', { songId: song, lyrics: text }],
            () => ['delete-song', { id: song }],
            () => ['shelve-song', { id: song }],
            () => ['choose-song-take', { songId: song, take: random.pick([null, 'like', 'unsure', 'dislike']) }],
            () => [
                'choose-song-closeness',
                { songId: song, closeness: random.pick([null, 'rough', 'getting_there', 'nearly_there']) },
            ],
            () => ['unshelve-song', { id: song }],
            () => ['record-sacem-declaration', { songId: song, on: random.chance(0.5) ? this.day(-30, 0) : null }],
            () => ['complete-song-stages', { songId: song }],
            () => ['set-stage-status', { stageId: stage, status: random.pick(STATUSES) }],
            () => ['add-stage', { songId: song, title: this.title('Stage'), position: null, notes: text }],
            () => ['remove-stage', { stageId: stage }],
            () => ['describe-stage', { stageId: stage, notes: text }],
            () => [
                'create-release',
                {
                    title: this.title('Release'),
                    type: random.pick(['single', 'ep', 'album']),
                    releaseOn: random.chance(0.8) ? this.day(-90, 150) : null,
                    tone: null,
                },
            ],
            () => [
                'reschedule-release',
                { id: release, releaseOn: random.chance(0.8) ? this.day(-30, 150) : null, shiftSingles: random.chance(0.5) },
            ],
            () => ['change-release-type', { id: release, type: random.pick(['single', 'ep', 'album']) }],
            () => ['delete-release', { id: release }],
            () => ['add-track', { releaseId: release, songId: song }],
            () => [
                'remove-track',
                { releaseId: release, songId: this.id('tracks', (row) => row.release_id === release, 'song_id') ?? song },
            ],
            () => ['promote-track-to-single', { releaseId: release, songId: song, releaseOn: this.day(0, 90) }],
            () => ['attach-single', { id: release, parentId: this.id('releases') }],
            () => ['detach-single', { id: release }],
            () => ['set-step-status', { stepId: step, status: random.pick(STATUSES) }],
            () => ['move-plan-step', { stepId: step, deadline: this.day() }],
            () => ['pin-plan-step', { stepId: step, on: random.chance(0.5) ? this.day() : null }],
            () => ['delete-plan-step', { stepId: step }],
            () => ['restore-template-steps', { releaseId: release }],
            () => ['catch-up-plan', { releaseId: release, status: random.pick(['done', 'skipped']) }],
            () => ['start-promotion', { songId: song, on: this.day(0, 60) }],
            () => ['stop-promotion', { songId: song, on: this.day(0, 60) }],
            async () => ['set-post-status', { key: (await this.post())?.key, status: random.pick(STATUSES) }],
            async () => [
                'set-video-progress',
                { keys: [(await this.post())?.key, (await this.post())?.key], progress: random.pick(['unshot', 'shot', 'cut']) },
            ],
            async () => ['mark-shoot', { day: this.day(-5, 0), keys: [...new Set([(await this.post())?.key, (await this.post())?.key])] }],
            async () => [
                'edit-post',
                {
                    key: (await this.post())?.key,
                    songId: maybeSong,
                    kind: random.pick(KINDS),
                    title: this.title('Video'),
                    notes: text,
                    seriesId: maybeSeries,
                },
            ],
            async () => ['move-post', { key: (await this.post())?.key, day: this.day(-10, 60) }],
            async () => ['swap-posts', { first: (await this.post())?.key, second: (await this.post())?.key }],
            async () => [
                'replace-post-series',
                { key: (await this.post())?.key, seriesId: series, ...(random.chance(0.5) ? { songId: maybeSong } : {}) },
            ],
            () => [
                'add-post',
                {
                    day: this.day(-5, 50),
                    songId: maybeSong,
                    kind: random.pick(KINDS),
                    title: this.title('Added'),
                    notes: text,
                    seriesId: maybeSeries,
                    status: random.pick(STATUSES),
                },
            ],
            async () => ['delete-post', { key: (await this.post((post) => post.deletable || random.chance(0.1)))?.key }],
            async () => {
                const post = await this.post();
                return [
                    'restore-post-days',
                    {
                        days: [
                            {
                                key: post?.key,
                                day: this.day(-10, 60),
                                left: { day: post?.day, status: post?.status },
                                blankAsOf: null,
                            },
                        ],
                        remove: null,
                        series: null,
                    },
                ];
            },
            async () => ['pick-clip', { linkId: clip, postKey: (await this.post())?.key }],
            () => ['unpick-clip', { linkId: clip }],
            () => ['tag-clips', { clips: [{ linkId: clip, songId: maybeSong, kind: random.pick(KINDS) }] }],
            () => ['mark-clips-used', { clips: [{ linkId: clip, on: random.chance(0.6) ? this.day(-20, 0) : null }] }],
            () => ['unlink-file', { linkId: clip }],
            async () => [
                'link-files',
                {
                    target: random.pick([
                        { type: 'song', id: song },
                        { type: 'release', id: release },
                        { type: 'plan_step', id: step },
                        { type: 'stage', id: stage },
                    ]),
                    paths: [random.pick(this.files)],
                    kind: null,
                },
            ],
            () => {
                const name = this.title('Series');
                const kind = random.pick(KINDS);
                const request = {
                    name,
                    premise: text,
                    rules: text,
                    videos: [{ day: 1, kind }],
                    videosPerShoot: random.int(1, 4),
                    everyDays: random.int(1, 21),
                    firstOn: this.day(0, 20),
                    state: random.pick(['pilot', 'active', 'paused']),
                };
                if (request.everyDays >= 4) {
                    request.videos.push({ day: 4, kind: 'studio_bts' });
                }
                return ['create-series', request];
            },
            () => {
                const name = this.title('Series');
                const kind = random.pick(KINDS);
                const videosPerShoot = random.int(1, 4);
                const videos = [{ day: 1, kind }, ...(videosPerShoot > 2 ? [{ day: 2, kind: 'performance' }] : [])];
                return ['edit-series', { seriesId: series, name, premise: text, rules: null, videos, videosPerShoot }];
            },
            () => [
                'set-series-state',
                {
                    seriesId: series,
                    state: random.pick(['pilot', 'active', 'paused', 'ended']),
                    ...(random.chance(0.6) ? { firstOn: this.day(0, 20), everyDays: random.int(1, 14) } : {}),
                },
            ],
            () => ['delete-series', { seriesId: series }],
            () => ['choose-rhythm-series', { seriesId: random.chance(0.8) ? (series ?? null) : null }],
            () => [
                'configure-publishing',
                {
                    everyDays: random.int(1, 7),
                    dayBefore: random.int(0, 3),
                    releaseDay: random.int(0, 3),
                    dayAfter: random.int(0, 3),
                    platforms: ['instagram'],
                    shootBatch: random.int(1, 10),
                },
            ],
            () => [
                'create-contributor',
                { creditedName: this.title('Person'), legalName: text, isSelf: false, sacemMember: false, ipi: null, coad: null },
            ],
            () => [
                'set-song-credits',
                {
                    songId: song,
                    writers: person === undefined ? [] : [{ contributorId: person, lyrics: true, music: true, shareBp: null }],
                    credits: person === undefined ? [] : [{ contributorId: person, role: 'producer', instrument: null }],
                },
            ],
            () => ['delete-contributor', { id: person }],
            () => ['edit-artist-identity', { artistName: text, labelName: text }],
        ];
        return random.pick(choices)();
    }
}

export const SEED = Number(process.env.SEED ?? 1);
export const STEPS = 45;

export async function world(seed, visit) {
    const app = TestKernel.boot();
    try {
        const player = new Player(app, randomFrom(seed));
        mkdirSync(app.dir.join('media'));
        for (const name of ['a.mp4', 'b.mov', 'c.wav', 'd.png', 'e.mp4']) {
            player.files.push(app.dir.join('media', name));
            writeFileSync(player.files.at(-1), name);
        }
        await player.seed();
        await visit(app, player, seed);
    } finally {
        app.close();
    }
}

export async function worlds(count, visit) {
    for (let seed = SEED; seed < SEED + count; seed += 1) {
        await world(seed, visit);
    }
}
