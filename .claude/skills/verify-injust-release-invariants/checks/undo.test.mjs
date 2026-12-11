import { expect, it } from 'vitest';
import { undoDelete, undoPostChange } from '../../../../src/renderer/vue/publishing/undo';
import { undoEdit, undoState } from '../../../../src/renderer/vue/series/undo';
import { STEPS, stillBroken, worlds } from './world.mjs';

const WORLDS = 20;
const open = (post) => ['todo', 'in_progress'].includes(post.status);

const POST_ACTIONS = {
    edit: {
        offered: (post) => post.step === null && !post.seriesFixed,
        command: (post, player) => [
            'edit-post',
            { key: post.key, songId: player.id('songs') ?? null, kind: 'song_story', title: 'Changed', notes: 'Changed' },
        ],
        undo: undoPostChange,
    },
    move: {
        offered: (post) => post.step === null,
        command: (post, player) => ['move-post', { key: post.key, day: player.day(0, 50) }],
        undo: undoPostChange,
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
    reset: {
        offered: (post) => post.resettable,
        command: (post) => ['reset-post', { key: post.key }],
        undo: undoPostChange,
    },
    delete: { offered: (post) => post.deletable, command: (post) => ['delete-post', { key: post.key }], undo: undoDelete },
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
    const known = new Set((await player.posts()).map(({ key }) => key));
    if (!(await app.invoke(...command(post, player))).ok) {
        return null;
    }
    const { channel, request } = undo(post);
    const answer = await app.invoke(channel, request);
    const found = (await player.posts()).find(({ key }) => (name === 'delete' ? !known.has(key) : key === post.key));
    const before = postOf(post);
    const after = found === undefined ? {} : postOf(found);
    const wrong = answer.ok
        ? Object.keys(before).filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
        : [answer.error.type];
    const what = wrong.map((field) => (field in before ? `${field} was ${String(before[field])}, is ${String(after[field])}` : field));
    return { name, wrong, how: `${name} ${post.key}, then Undo: ${what.join('; ')}` };
}

const SERIES_ACTIONS = {
    pause: {
        offered: (series) => ['pilot', 'active'].includes(series.state),
        command: (series) => ['set-series-state', { seriesId: series.id, state: 'paused' }],
        undo: undoState,
    },
    end: {
        offered: (series) => series.state !== 'ended',
        command: (series) => ['set-series-state', { seriesId: series.id, state: 'ended' }],
        undo: undoState,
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
                kind: null,
                everyDays: player.random.int(1, 14),
                firstOn: player.day(1, 20),
            },
        ],
        undo: undoEdit,
    },
};

async function seriesState(app, player, id) {
    const series = (await app.data('show-series', {})).series.find((candidate) => candidate.id === id);
    const episodes = (await player.posts()).filter((post) => post.key.startsWith(`e:${id}:`)).map((post) => `${post.key} ${post.status}`);
    const { name, premise, rules, kind, state, everyDays, firstOn, published } = series;
    return { name, premise, rules, kind, state, everyDays, firstOn, published, episodes };
}

async function trySeries(app, player, name) {
    const { offered, command, undo } = SERIES_ACTIONS[name];
    const list = (await app.data('show-series', {})).series;
    const series = player.random.pick(list.filter((candidate) => !candidate.feedsRhythm && offered(candidate)));
    if (series === undefined) {
        return null;
    }
    const before = await seriesState(app, player, series.id);
    const [channel, request] = command(series, player);
    if (!(await app.invoke(channel, request)).ok) {
        return null;
    }
    const back = undo(series, request);
    const answer = await app.invoke(back.channel, back.request);
    const after = await seriesState(app, player, series.id);
    const wrong = answer.ok
        ? Object.keys(before).filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
        : [answer.error.type];
    const extra = after.episodes.filter((episode) => !before.episodes.includes(episode));
    return {
        name,
        wrong,
        earlier: name === 'edit' && request.firstOn < series.firstOn,
        how: `${name} a series starting ${String(series.firstOn)} (${String(request.firstOn ?? 'same')}), then Undo: ${wrong.join(', ')}; new episodes ${extra.join(', ')}`,
    };
}

let tried;
const everything = () =>
    (tried ??= (async () => {
        const results = [];
        await worlds(WORLDS, async (app, player, seed) => {
            for (let step = 1; step <= STEPS; step += 1) {
                await app.invoke(...(await player.next()));
                for (const name of Object.keys(POST_ACTIONS)) {
                    results.push([await tryPost(app, player, name), seed, step]);
                }
                for (const name of Object.keys(SERIES_ACTIONS)) {
                    results.push([await trySeries(app, player, name), seed, step]);
                }
            }
        });
        return results.flatMap(([result, seed, step]) =>
            result === null ? [] : [{ ...result, how: `seed ${String(seed)}, after command ${String(step)}: ${result.how}` }],
        );
    })());

const lostProgress = ({ name, wrong }) => ['delete', 'reset'].includes(name) && wrong.join() === 'progress';
const refusedReset = ({ name, wrong }) => name === 'reset' && wrong.join() === 'shared.not_found.post';
const ghostEpisodes = ({ earlier, wrong }) => earlier === true && wrong.join() === 'episodes';
const told = (results) => results.filter(({ wrong }) => wrong.length > 0).map(({ how }) => how);

it('Undo puts a post or a series back as it was', async () => {
    const results = await everything();
    for (const name of [...Object.keys(POST_ACTIONS), ...Object.keys(SERIES_ACTIONS)]) {
        expect(results.filter((result) => result.name === name).length, `${name} was tried too little`).toBeGreaterThan(20);
    }
    expect(told(results.filter((result) => !lostProgress(result) && !refusedReset(result) && !ghostEpisodes(result)))).toEqual([]);
});

it('KNOWN U1 still there: Undo of Back to the plan is refused and what the post held is gone', async () => {
    stillBroken('U1', told((await everything()).filter(refusedReset)));
});

it('KNOWN U2 still there: Undo of Delete post or Back to the plan forgets that the video was shot or cut', async () => {
    stillBroken('U2', told((await everything()).filter(lostProgress)));
});

it('KNOWN U3 still there: Undo of a series edit that starts earlier leaves episodes nobody planned', async () => {
    stillBroken('U3', told((await everything()).filter(ghostEpisodes)));
});
