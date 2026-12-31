import { expect, it } from 'vitest';
import { undoDelete, undoMove, undoPostChange } from '../../../../src/renderer/vue/domain/publishing/undo';
import { undoEdit, undoState } from '../../../../src/renderer/vue/domain/series/undo';
import { SEED, STEPS, stillBroken, world, worlds, rowsOf } from './world.mjs';

const WORLDS = 20;
const open = (post) => ['todo', 'in_progress'].includes(post.status);

const POST_ACTIONS = {
    edit: {
        offered: (post) => post.step === null,
        command: (post, player) => [
            'edit-post',
            { key: post.key, songId: player.id('songs') ?? null, kind: 'song_story', title: 'Changed', notes: 'Changed' },
        ],
        undo: undoPostChange,
    },
    replace: {
        offered: (post) => post.step === null && open(post) && post.clips.length === 0,
        command: (post, player) => [
            'replace-post-series',
            { key: post.key, seriesId: player.id('series', (row) => row.id !== post.series?.id && row.state !== 'ended') },
        ],
        undo: undoPostChange,
    },
    move: {
        offered: (post) => post.step === null,
        command: (post, player) => ['move-post', { key: post.key, day: player.day(0, 50) }],
        undo: (_, change) => undoMove(change),
    },
    swap: {
        offered: (post) => open(post),
        command: async (post, player) => {
            const other = await player.post((found) => open(found) && found.key !== post.key && found.day !== post.day);
            return ['swap-posts', { first: post.key, second: other?.key }];
        },
        undo: (_, change) => undoMove(change),
    },
    tick: {
        offered: (post) => post.step === null && open(post),
        command: (post) => ['set-post-status', { key: post.key, status: 'done' }],
        undo: undoPostChange,
    },
    skip: {
        offered: (post) => post.step === null && open(post),
        command: (post) => ['set-post-status', { key: post.key, status: 'skipped' }],
        undo: undoPostChange,
    },
    delete: {
        offered: (post) => post.deletable,
        command: (post) => ['delete-post', { key: post.key }],
        undo: (post, change) => undoDelete(post, change),
    },
};

const postOf = (post) => ({
    day: post.day,
    song: post.song?.id ?? null,
    kind: post.kind,
    title: post.title,
    notes: post.notes,
    status: post.status,
    progress: post.progress,
    series: post.series?.id ?? null,
    clips: post.clips.map((clip) => clip.linkId).sort(),
});

async function tryPost(app, player, name) {
    const { offered, command, undo } = POST_ACTIONS[name];
    const post = await player.post(offered);
    if (post === undefined) {
        return null;
    }
    const others = new Map((await player.posts()).map((other) => [other.key, other]));
    const blank = new Set(rowsOf(app, 'posts').filter((row) => row.blank).map((row) => row.slot));
    const moved = await app.invoke(...(await command(post, player)));
    if (!moved.ok) {
        return null;
    }
    const { channel, request } = undo(post, moved.data);
    const answer = await app.invoke(channel, request);
    const posts = await player.posts();
    const found = posts.find(({ key }) => (name === 'delete' ? !others.has(key) : key === post.key));
    const before = postOf(post);
    const after = found === undefined ? {} : postOf(found);
    const replanned = (other) =>
        Boolean(moved.data.series) && blank.has(other.key) && other.key.startsWith(`e:${moved.data.series.id}:`) && other.key.endsWith(other.day);
    const shifted = posts
        .filter((other) => other.key !== post.key && others.has(other.key) && others.get(other.key).day !== other.day)
        .filter((other) => !replanned(other))
        .map((other) => `day of ${other.key}`);
    const lost = [...others.values()]
        .filter((other) => other.key !== post.key && !open(other) && !posts.some(({ key }) => key === other.key))
        .map((other) => `${other.key} is gone`);
    const wrong = answer.ok
        ? [...Object.keys(before).filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field])), ...shifted, ...lost]
        : [answer.error.type];
    const what = wrong.map((field) => (field in before ? `${field} was ${String(before[field])}, is ${String(after[field])}` : field));
    return { name, wrong, how: `${name} ${post.key}, then Undo: ${what.join('; ')}` };
}

const SERIES_ACTIONS = {
    pause: {
        offered: (series) => ['pilot', 'active'].includes(series.state),
        command: (series) => ['set-series-state', { seriesId: series.id, state: 'paused' }],
        undo: (series, _, change) => undoState(series, change.days),
    },
    end: {
        offered: (series) => series.state !== 'ended',
        command: (series) => ['set-series-state', { seriesId: series.id, state: 'ended' }],
        undo: (series, _, change) => undoState(series, change.days),
    },
    edit: {
        offered: (series) => series.firstOn !== null,
        command: (series, player) => [
            'edit-series',
            {
                seriesId: series.id,
                name: `${series.name} changed`,
                premise: 'changed',
                rules: null,
                videos: [
                    { day: 1, kind: null },
                    { day: 2, kind: 'performance' },
                ],
                videosPerShoot: player.random.int(1, 60),
                everyDays: player.random.int(2, 14),
                firstOn: player.day(1, 20),
            },
        ],
        undo: (series, request, change) => undoEdit(series, request, change.days),
    },
};

async function seriesState(app, player, id) {
    const series = (await player.read('show-series')).series.find((candidate) => candidate.id === id);
    const episodes = (await player.posts()).filter((post) => post.key.startsWith(`e:${id}:`)).map((post) => ({ key: post.key, day: post.day, status: post.status, number: post.series?.number ?? null }));
    const { name, premise, rules, videos, state, everyDays, firstOn, published } = series;
    episodes.sort((a, b) => a.key.localeCompare(b.key));
    return { name, premise, rules, videos, state, everyDays, firstOn, published, episodes };
}

async function trySeries(app, player, name) {
    const { offered, command, undo } = SERIES_ACTIONS[name];
    const list = (await player.read('show-series')).series;
    const series = player.random.pick(list.filter((candidate) => !candidate.feedsRhythm && offered(candidate)));
    if (series === undefined) {
        return null;
    }
    const rhythm = (await player.posts()).filter((post) => post.series?.id === series.id && post.origin === 'rhythm' && open(post));
    const before = await seriesState(app, player, series.id);
    const [channel, request] = command(series, player);
    const offSlot = new Set(rowsOf(app, 'posts').filter((row) => row.blank && !row.slot.includes(row.day)).map((row) => row.slot));
    const changed = await app.invoke(channel, request);
    if (!changed.ok) {
        return null;
    }
    const back = undo(series, request, changed.data);
    const answer = await app.invoke(back.channel, back.request);
    const after = await seriesState(app, player, series.id);
    const days = new Map(rowsOf(app, 'posts').map((row) => [row.slot, row.day]));
    const passed = (day) => rhythm.filter((post) => post.day < day && days.get(post.key) > day).length;
    const episodes = before.episodes.map((episode) =>
        episode.number === null ? episode : { ...episode, number: episode.number - passed(episode.day) },
    );
    const rebuilt = ({ key, day }) =>
        name !== 'edit' && offSlot.has(key) && after.episodes.some((episode) => episode.key === key && key.includes(episode.day))
            ? after.episodes.find((episode) => episode.key === key).day
            : day;
    const expected = { ...before, episodes: episodes.map((episode) => ({ ...episode, day: rebuilt(episode) })) };
    const wrong = answer.ok
        ? Object.keys(expected).filter((field) => JSON.stringify(expected[field]) !== JSON.stringify(after[field]))
        : [answer.error.type];
    const told = new Set(expected.episodes.map((episode) => JSON.stringify(episode)));
    const extra = after.episodes.map((episode) => JSON.stringify(episode)).filter((episode) => !told.has(episode));
    return {
        name,
        wrong,
        how: `${name} a series starting ${String(series.firstOn)} (${String(request.firstOn ?? 'same')}), then Undo: ${wrong.join(', ')}; changed episodes ${extra.join(', ')}`,
    };
}

const lostProgress = ({ name, wrong }) => name === 'delete' && wrong.join() === 'progress';
const told = (results) => results.filter(({ wrong }) => wrong.length > 0).map(({ how }) => how);

const tried = [];

it.each(Array.from({ length: WORLDS }, (_, index) => SEED + index))('Undo puts a post or a series back as it was (seed %i)', async (seed) => {
    const results = [];
    await world(seed, async (app, player) => {
        for (let step = 1; step <= STEPS; step += 1) {
            await app.invoke(...(await player.next()));
            const attempts = [
                ...Object.keys(POST_ACTIONS).map((name) => () => tryPost(app, player, name)),
                ...Object.keys(SERIES_ACTIONS).map((name) => () => trySeries(app, player, name)),
            ];
            for (const attempt of attempts) {
                const result = await attempt();
                if (result !== null) {
                    results.push({ ...result, how: `seed ${String(seed)}, after command ${String(step)}: ${result.how}` });
                }
            }
        }
    });
    tried.push(...results);
    expect(told(results.filter((result) => !lostProgress(result)))).toEqual([]);
});

it('every Undo was tried often enough over all the seeds', () => {
    for (const name of [...Object.keys(POST_ACTIONS), ...Object.keys(SERIES_ACTIONS)]) {
        expect(tried.filter((result) => result.name === name).length, `${name} was tried too little`).toBeGreaterThan(20);
    }
});

it('KNOWN U2 still there: Undo of Delete post forgets that the video was shot or cut', async () => {
    const results = [];
    await worlds(1, async (app, player) => {
        const { key } = await app.data('add-post', { day: player.today, songId: null, kind: null, title: 'Shot', notes: null });
        await app.data('set-video-progress', { keys: [key], progress: 'shot' });
        results.push(await tryPost(app, player, 'delete'));
    });
    stillBroken('U2', told(results.filter(lostProgress)));
});
