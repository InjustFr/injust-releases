import { expect, it } from 'vitest';
import { TestKernel } from '../../../../tests/support/TestKernel';
import { SEED, STEPS, tablesOf, worlds } from './world.mjs';

const WORLDS = 80;

const REMOVERS = {
    songs: ['delete-song'],
    releases: ['delete-release'],
    contributors: ['delete-contributor'],
    series: ['delete-series'],
    posts: ['delete-post', 'delete-song'],
    stages: ['delete-song', 'remove-stage'],
    plan_steps: ['delete-release', 'delete-plan-step', 'change-release-type'],
    tracks: ['delete-song', 'delete-release', 'remove-track'],
    file_links: ['unlink-file', 'delete-song', 'delete-release'],
    promotion_marks: ['delete-song', 'start-promotion', 'stop-promotion'],
    song_writers: ['delete-song', 'set-song-credits'],
    song_credits: ['delete-song', 'set-song-credits'],
};
const identity = {
    tracks: (row) => `${row.release_id}/${row.song_id}`,
    song_writers: (row) => `${row.song_id}/${row.contributor_id}`,
    song_credits: (row) => `${row.song_id}/${row.contributor_id}/${row.role}/${row.instrument}`,
};
const worked = (table, row) => table !== 'posts' || row.blank === 0;
const namesIn = (tables, table) =>
    new Set(tables[table].filter((row) => worked(table, row)).map(identity[table] ?? ((row) => row.id)));

it(`only a deleting command takes data away, a refused one changes nothing, and an export restores exactly (seeds ${String(SEED)} to ${String(SEED + WORLDS - 1)}, ${String(STEPS)} commands each)`, async () => {
    let done = 0;
    await worlds(WORLDS, async (app, player, seed) => {
        let before = tablesOf(app);
        for (let step = 0; step < STEPS; step += 1) {
            if (player.random.chance(0.05)) {
                app.clock.advance(86_400_000 * player.random.int(1, 9));
            }
            const [channel, payload] = await player.next();
            const answer = await app.invoke(channel, payload);
            done += answer.ok ? 1 : 0;
            const after = tablesOf(app);
            for (const [table, allowed] of Object.entries(REMOVERS)) {
                const left = namesIn(after, table);
                const lost = [...namesIn(before, table)].filter((name) => !left.has(name));
                if (lost.length > 0) {
                    expect(
                        allowed,
                        `seed ${seed}, command ${step}: ${channel} ${JSON.stringify(payload)} removed ${table} ${lost}`,
                    ).toContain(channel);
                }
            }
            if (!answer.ok) {
                expect(
                    after,
                    `seed ${seed}, command ${step}: ${channel} was refused (${answer.error.type}) and still changed something`,
                ).toEqual(before);
            }
            before = after;
        }
        app.kernel.fillPlan();
        before = tablesOf(app);
        const path = app.dir.join('export.json');
        app.native.dialogs.answerSave(path);
        await app.data('export-data', {});
        app.native.dialogs.answerOpen([path]);
        await app.data('create-song', { title: 'Since the export' });
        await app.data('restore-from-export', {});
        const userDataDir = app.kernel.config.userDataDir;
        const next = TestKernel.boot({ userDataDir, now: app.clock.now().toString() });
        try {
            const notice = next.kernel.handlers.showSession.handle().bootNotice;
            expect(notice.type, `seed ${seed}: ${JSON.stringify(notice)}`).toBe('restored');
            expect(tablesOf(next), `seed ${seed}: the restored data differs from the exported data`).toEqual(before);
        } finally {
            next.close();
        }
    });
    expect(done).toBeGreaterThan((WORLDS * STEPS) / 3);
});
