import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChannelName, RequestOf, ResponseOf } from '../../../../src/contract/channels';
import type { PostChangeView, PostView, PublishingView } from '../../../../src/contract/views';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';
import { writeMp4 } from '../../../support/VideoFixtures';

const HOUR = {
    name: '1 Hour / 1 Song',
    premise: null,
    rules: null,
    videos: [{ day: 1, kind: null }],
    videosPerShoot: 1,
    everyDays: 7,
    firstOn: '2027-07-06',
    state: 'pilot' as const,
};
const BONUS = { songId: null, kind: null, title: 'Bonus', notes: null };

describe('Undo of a moved, swapped, added or deleted post leaves what changed since (V2, V8)', () => {
    let app: TestKernel;
    let studio: Studio;
    let dm: string;

    const run = async <C extends ChannelName>(channel: C, request: RequestOf<C>): Promise<ResponseOf<C>> => {
        app.clock.advance(1000);
        return app.data(channel, request);
    };
    const undoMove = async ({ days, series }: PostChangeView): Promise<void> => {
        await run('restore-post-days', { days, remove: null, series });
    };
    const undoAdd = async ({ key, left, days }: PostChangeView): Promise<void> => {
        await run('restore-post-days', {
            days,
            remove: key === null || left === null ? null : { key, left },
            series: null,
        });
    };
    const undoDelete = async (deleted: PostView, { days }: PostChangeView): Promise<void> => {
        await run('add-post', { day: deleted.day, ...BONUS, days });
    };
    const worked = async (...keys: string[]): Promise<void> => {
        await run('set-video-progress', { keys, progress: 'shot' });
    };
    const view = (): Promise<PublishingView> => app.data('show-publishing', {});
    const post = async (key: string): Promise<PostView> => {
        const all = await view();
        const found = [...all.missed, ...all.posts].find((candidate) => candidate.key === key);
        if (found === undefined) {
            throw new Error(`no post ${key}`);
        }
        return found;
    };
    const stateOf = async (key: string): Promise<[string, string]> => {
        const { day, status } = await post(key);
        return [day, status];
    };
    const keyOn = async (day: string): Promise<string> => (await view()).posts.find((one) => one.day === day)?.key ?? '';
    const series = async (): Promise<string> => {
        await run('create-series', HOUR);
        return (await app.data('show-series', {})).series.find((one) => one.name === HOUR.name)?.id ?? '';
    };
    const episodes = async (id: string): Promise<string[]> =>
        (await view()).posts
            .filter((one) => one.key.startsWith(`e:${id}:`))
            .map((one) => one.day)
            .sort();
    const firstOn = (id: string): unknown => app.kernel.database.get('SELECT first_on FROM series WHERE id = :id', { id });

    beforeEach(async () => {
        app = TestKernel.boot({ now: '2027-07-01T09:00:00+02:00' });
        studio = new Studio(app);
        dm = await studio.createSong('Darkest Memories');
        await app.data('start-promotion', { songId: dm, on: '2027-07-01' });
    });

    afterEach(() => {
        app.close();
    });

    it('V14 naming a filmed video keeps it in its shoot, Undo too; another song takes it out', async () => {
        await run('add-post', { day: '2027-07-08', songId: null, kind: null, title: 'Take', notes: null });
        const key = (await view()).posts.find((one) => one.title === 'Take')?.key ?? '';
        await run('mark-shoot', { day: '2027-07-01', keys: [key] });
        await run('set-video-progress', { keys: [key], progress: 'cut' });
        const row = (): unknown => app.kernel.database.all('SELECT shot_at, cut_at, shoot_id FROM posts WHERE shoot_id IS NOT NULL');
        const filmed = row();
        expect(filmed).toHaveLength(1);
        const edit = { key, kind: null, notes: null };
        await run('edit-post', { ...edit, songId: dm, title: null });
        expect(row()).toEqual(filmed);
        const before = { day: '2027-07-08', status: 'todo' as const, progress: 'cut' as const };
        await run('edit-post', { ...edit, ...before, songId: null, title: 'Take' });
        expect(row()).toEqual(filmed);
        await run('edit-post', { ...edit, songId: dm, title: null });
        await run('edit-post', { ...edit, songId: await studio.createSong('Other'), title: null });
        expect([(await post(key)).progress, row()]).toEqual(['unshot', []]);
    });

    it('leaves a pushed video where it was moved by hand since', async () => {
        const first = await keyOn('2027-07-03');
        const second = await keyOn('2027-07-05');
        await run('set-video-progress', { keys: [second], progress: 'shot' });
        const moved = await run('move-post', { key: first, day: '2027-07-07' });
        await run('move-post', { key: second, day: '2027-08-01' });
        await undoMove(moved);
        expect((await post(second)).day).toBe('2027-08-01');
    });

    it('leaves the videos ticked, skipped or started since, and restores the others', async () => {
        const keys = await Promise.all(['2027-07-03', '2027-07-05', '2027-07-07', '2027-07-09', '2027-07-11'].map(keyOn));
        const [first = '', done = '', skipped = '', started = ''] = keys;
        await worked(...keys);
        const moved = await run('move-post', { key: first, day: '2027-07-11' });
        await run('set-post-status', { key: done, status: 'done' });
        await run('set-post-status', { key: skipped, status: 'skipped' });
        await run('set-post-status', { key: started, status: 'in_progress' });
        await undoMove(moved);
        expect(await Promise.all(keys.map(stateOf))).toEqual([
            ['2027-07-03', 'todo'],
            ['2027-07-03', 'done'],
            ['2027-07-05', 'skipped'],
            ['2027-07-07', 'in_progress'],
            ['2027-07-11', 'todo'],
        ]);
    });

    it('succeeds when every video changed since', async () => {
        const first = await keyOn('2027-07-03');
        const second = await keyOn('2027-07-05');
        await worked(second);
        const moved = await run('move-post', { key: first, day: '2027-07-05' });
        await run('set-post-status', { key: first, status: 'done' });
        await run('set-post-status', { key: second, status: 'done' });
        await undoMove(moved);
        expect([await stateOf(first), await stateOf(second)]).toEqual([
            ['2027-07-05', 'done'],
            ['2027-07-03', 'done'],
        ]);
    });

    it('keeps an added video that changed since, and still restores the others', async () => {
        const pushed = await keyOn('2027-07-05');
        await worked(pushed);
        const added = await run('add-post', { day: '2027-07-05', ...BONUS });
        await run('set-post-status', { key: added.key ?? '', status: 'done' });
        await undoAdd(added);
        expect(await stateOf(added.key ?? '')).toEqual(['2027-07-05', 'done']);
        expect((await post(pushed)).day).toBe('2027-07-05');
    });

    it('brings a deleted video back and leaves a neighbour that changed since', async () => {
        const neighbour = await keyOn('2027-07-05');
        await worked(neighbour);
        const added = await run('add-post', { day: '2027-07-05', ...BONUS });
        const bonus = await post(added.key ?? '');
        const deleted = await run('delete-post', { key: bonus.key });
        await run('set-post-status', { key: neighbour, status: 'skipped' });
        await undoDelete(bonus, deleted);
        expect(await stateOf(neighbour)).toEqual(['2027-07-05', 'skipped']);
        expect((await view()).posts.filter((one) => one.title === 'Bonus').map((one) => one.day)).toEqual(['2027-07-05']);
    });

    it('leaves a posting step whose deadline or status changed since', async () => {
        const single = await studio.createRelease('Single', 'single', '2027-07-30');
        await studio.addTrack(single, dm);
        const cover = (await view()).posts.find((one) => one.step?.templateKey === 'cover_reveal');
        const [key, stepId] = [cover?.key ?? '', cover?.step?.id ?? ''];
        let moved = await run('move-post', { key, day: '2027-07-12' });
        await run('move-plan-step', { stepId, deadline: '2027-07-14' });
        await undoMove(moved);
        expect((await post(key)).day).toBe('2027-07-14');
        moved = await run('move-post', { key, day: '2027-07-16' });
        await run('set-step-status', { stepId, status: 'in_progress' });
        await undoMove(moved);
        expect(await stateOf(key)).toEqual(['2027-07-16', 'in_progress']);
    });

    it('gives a blank episode back as blank: pausing the series removes it', async () => {
        const id = await series();
        const moved = await run('move-post', { key: `e:${id}:2027-07-06`, day: '2027-07-08' });
        await undoMove(moved);
        await run('set-series-state', { seriesId: id, state: 'paused' });
        expect(await episodes(id)).toEqual([]);
    });

    it('gives the earlier episodes the move had kept back as blank', async () => {
        const id = await series();
        const moved = await run('move-post', { key: `e:${id}:2027-07-13`, day: '2027-07-15' });
        await undoMove(moved);
        expect(firstOn(id)).toEqual({ first_on: '2027-07-06' });
        await run('set-series-state', { seriesId: id, state: 'paused' });
        expect(await episodes(id)).toEqual([]);
    });

    it('leaves the first day and the kept episodes when the moved video changed since', async () => {
        const id = await series();
        const key = `e:${id}:2027-07-13`;
        const moved = await run('move-post', { key, day: '2027-07-15' });
        await run('set-post-status', { key, status: 'done' });
        await undoMove(moved);
        expect(await stateOf(key)).toEqual(['2027-07-15', 'done']);
        expect(firstOn(id)).toEqual({ first_on: '2027-07-15' });
        await run('set-series-state', { seriesId: id, state: 'paused' });
        expect(await episodes(id)).toEqual(['2027-07-06', '2027-07-15']);
    });

    it('leaves the kept episodes the move slid when the moved video changed since', async () => {
        const id = await series();
        const key = `e:${id}:2027-07-06`;
        const moved = await run('move-post', { key, day: '2027-07-22' });
        const left = await episodes(id);
        await run('set-post-status', { key, status: 'done' });
        await undoMove(moved);
        expect(moved.series?.kept.length).toBe(2);
        expect(moved.series?.kept.every((entry) => entry.day !== entry.left.day)).toBe(true);
        expect(await episodes(id)).toEqual(left);
    });

    it('gives a video slid by its own move back as blank when the clock runs', async () => {
        const id = await series();
        await run('set-post-status', { key: `e:${id}:2027-07-13`, status: 'done' });
        const key = await keyOn('2027-07-03');
        const read = app.clock.now.bind(app.clock);
        vi.spyOn(app.clock, 'now').mockImplementation(() => {
            app.clock.advance(1);
            return read();
        });
        const moved = await run('move-post', { key, day: '2027-07-13' });
        expect(moved.days[0]?.left.day).not.toBe('2027-07-13');
        await undoMove(moved);
        expect(app.kernel.database.get('SELECT day, blank FROM posts WHERE id = :id', { id: key.slice(2) })).toEqual({
            day: '2027-07-03',
            blank: 1,
        });
    });

    it.each(['shot', 'clip'])('keeps a video worked on since the move (%s), on its old day', async (work) => {
        const id = await series();
        const key = `e:${id}:2027-07-06`;
        const moved = await run('move-post', { key, day: '2027-07-08' });
        if (work === 'shot') {
            await run('set-video-progress', { keys: [key], progress: 'shot' });
        } else {
            const path = writeMp4(app.dir.join('take.mov'));
            await run('link-files', { target: { type: 'song', id: dm }, paths: [path], kind: null });
            const linkId = (await app.data('show-footage', {})).clips[0]?.link.id ?? '';
            await run('pick-clip', { linkId, postKey: key });
        }
        await undoMove(moved);
        expect((await post(key)).day).toBe('2027-07-06');
        await run('set-series-state', { seriesId: id, state: 'paused' });
        expect(await episodes(id)).toEqual(['2027-07-06']);
    });

    it('lets a blank release-week video follow the release again', async () => {
        const single = await studio.createRelease('Single', 'single', '2027-07-30');
        await studio.addTrack(single, dm);
        const key = `w:${single}:-1:0`;
        const moved = await run('move-post', { key, day: '2027-07-20' });
        await undoMove(moved);
        await run('reschedule-release', { id: single, releaseOn: '2027-08-06', shiftSingles: false });
        expect((await post(key)).day).toBe('2027-08-05');
    });

    const clashingDay = async (): Promise<{ episode: string; rhythm: string }> => {
        const ids: string[] = [];
        for (const name of ['One', 'Two', 'Three']) {
            await run('create-series', { ...HOUR, name, firstOn: '2027-07-16' });
            ids.push((await app.data('show-series', {})).series.find((one) => one.name === name)?.id ?? '');
        }
        const rhythm = await keyOn('2027-07-17');
        return { episode: `e:${ids[0] ?? ''}:2027-07-16`, rhythm };
    };
    const daysOf = async (...keys: string[]): Promise<string[]> => {
        const found: string[] = [];
        for (const key of keys) {
            found.push((await post(key)).day);
        }
        return found;
    };

    it('puts both swapped videos back when the fill slid the rhythm video off an episode day', async () => {
        const { episode, rhythm } = await clashingDay();
        const swapped = await run('swap-posts', { first: episode, second: rhythm });
        expect(await daysOf(episode, rhythm)).toEqual(['2027-07-17', '2027-07-19']);
        await undoMove(swapped);
        expect(await daysOf(episode, rhythm)).toEqual(['2027-07-16', '2027-07-17']);
        app.kernel.fillPlan();
        app.kernel.close();
        app = TestKernel.boot({ now: '2027-07-01T10:00:00+02:00', userDataDir: app.dir.join('userData') });
        expect(await daysOf(episode, rhythm)).toEqual(['2027-07-16', '2027-07-17']);
    });

    it('puts back every other worked video the swap made slide', async () => {
        const later = await keyOn('2027-07-19');
        await worked(later);
        const { episode, rhythm } = await clashingDay();
        const swapped = await run('swap-posts', { first: episode, second: rhythm });
        expect((await post(later)).day).not.toBe('2027-07-19');
        await undoMove(swapped);
        expect(await daysOf(episode, rhythm, later)).toEqual(['2027-07-16', '2027-07-17', '2027-07-19']);
    });

    it('leaves a swapped video that changed since and restores the other', async () => {
        const first = await keyOn('2027-07-03');
        const second = await keyOn('2027-07-05');
        await worked(second);
        const swapped = await run('swap-posts', { first, second });
        await run('set-post-status', { key: first, status: 'done' });
        await undoMove(swapped);
        expect(await daysOf(first, second)).toEqual(['2027-07-05', '2027-07-05']);
    });

    it.each(['untouched', 'shot'])('gives a swapped blank video back as blank only when %s', async (work) => {
        const first = await keyOn('2027-07-03');
        const second = await keyOn('2027-07-05');
        const swapped = await run('swap-posts', { first, second });
        if (work === 'shot') {
            await worked(first);
        }
        await undoMove(swapped);
        expect(await daysOf(first, second)).toEqual(['2027-07-03', '2027-07-05']);
        expect(app.kernel.database.get('SELECT blank FROM posts WHERE id = :id', { id: first.slice(2) })).toEqual({
            blank: work === 'shot' ? 0 : 1,
        });
    });

    it('puts a swapped posting step and the other video back', async () => {
        const single = await studio.createRelease('Single', 'single', '2027-07-30');
        await studio.addTrack(single, dm);
        const key = `s:${(await studio.planStep(single, 'cover_reveal')).id}`;
        const other = await keyOn('2027-07-03');
        const before = await daysOf(key, other);
        const swapped = await run('swap-posts', { first: key, second: other });
        await undoMove(swapped);
        expect(await daysOf(key, other)).toEqual(before);
    });
});
