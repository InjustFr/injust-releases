import { execFile } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync, writeSync, closeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createTempDir } from '../../../../tests/support/TempDir';
import { TestKernel } from '../../../../tests/support/TestKernel';
import { stillBroken } from './world.mjs';

const dir = createTempDir('injust-restore-');
const script = dir.join('start', 'start.mjs');
const chosen = dir.join('chosen.json');
const WORKERS = 8;
let runs = 0;

const start = (userData, stop = 'run', at = 0) =>
    new Promise((resolve) => {
        execFile(process.execPath, [script, userData, stop, String(at)], { maxBuffer: 1 << 26 }, (_error, stdout, stderr) => {
            resolve(stdout === '' ? { died: true, stderr } : JSON.parse(stdout));
        });
    });

const copyOf = (name) => {
    runs += 1;
    const path = dir.join(`run-${String(runs)}`);
    cpSync(dir.join(name), path, { recursive: true });
    return path;
};

const askFor = (userData, path) => {
    writeFileSync(`${userData}/restore-pending.json`, JSON.stringify({ path, requestedAt: '2026-10-08T07:00:00.000Z' }));
};

const BACKUP = ['backup_enabled', 'backup_folder', 'last_backup_at', 'last_backup_error'];
const without = (row) => Object.fromEntries(Object.entries(row).filter(([key]) => !BACKUP.includes(key)));
const dataOf = ({ tables }) => JSON.stringify({ ...tables, preferences: tables.preferences.map(without) });
const settingsOf = ({ tables, sharing }) => JSON.stringify([tables.preferences.map((row) => BACKUP.map((key) => row[key])), sharing]);
const songsOf = ({ tables }) => (tables.songs.length === 0 ? 'no song at all' : tables.songs.map((song) => song.title).join(' + '));

beforeAll(async () => {
    await build({
        configFile: false,
        logLevel: 'error',
        root: fileURLToPath(new URL('../../../..', import.meta.url)),
        ssr: { noExternal: true },
        build: {
            ssr: fileURLToPath(new URL('start.mjs', import.meta.url)),
            outDir: dir.join('start'),
            rollupOptions: { output: { entryFileNames: 'start.mjs' } },
        },
    });
    const app = TestKernel.boot({ userDataDir: dir.join('live') });
    mkdirSync(dir.join('backups'));
    await app.data('create-song', { title: 'In the export' });
    app.native.dialogs.answerSave(chosen);
    await app.data('export-data', {});
    app.native.dialogs.answerOpen([dir.join('backups')]);
    await app.data('choose-backup-folder', {});
    await app.data('configure-task-sharing', { enabled: true });
    app.kernel.database.exec("INSERT INTO mossydew_links VALUES ('step:linked', 'task-linked', 'abcd1234', 0, NULL)");
    await app.data('create-song', { title: 'Since the export' });
    app.kernel.database.checkpoint();
    const { id } = await app.data('create-song', { title: 'Saved just before the damage' });
    cpSync(dir.join('live'), dir.join('crashed'), { recursive: true });
    await app.data('delete-song', { id });
    app.kernel.close();
});

afterAll(() => {
    dir.dispose();
});

async function stopEverywhere() {
    const before = await start(copyOf('live'));
    const finished = copyOf('live');
    askFor(finished, chosen);
    const after = await start(finished);
    expect(songsOf(before)).toBe('In the export + Since the export');
    expect(songsOf(after)).toBe('In the export');
    expect(settingsOf(after), 'a restore that runs to its end changes the backup or sharing settings').toBe(settingsOf(before));

    const last = after.steps.findIndex((step) => step.startsWith('unlinkSync /restore-pending')) + 2;
    const stops = ['kill', 'fail'].flatMap((stop) =>
        [false, true].flatMap((gone) => Array.from({ length: last }, (_, index) => ({ stop, gone, at: index + 1 }))),
    );
    const broken = [];
    const worker = async () => {
        for (let next = stops.pop(); next !== undefined; next = stops.pop()) {
            const { stop, gone, at } = next;
            const userData = copyOf('live');
            const source = `${userData}.json`;
            copyFileSync(chosen, source);
            askFor(userData, source);
            await start(userData, stop, at);
            if (gone) {
                rmSync(source);
            }
            const then = await start(userData);
            const step = after.steps[at - 1].replace(/\d{8}T\d{6}/u, '<time>');
            const nth = after.steps.slice(0, at).filter((name) => name === after.steps[at - 1]).length;
            const found = lostIn(then, before, after);
            if (found !== null) {
                broken.push({
                    ...found,
                    step,
                    nth,
                    how: `${stop === 'kill' ? 'killed just before' : 'error from'} step ${String(at)}, ${step}${gone ? '; export gone at the next start' : ''}`,
                });
            }
            rmSync(userData, { recursive: true });
        }
    };
    await Promise.all(Array.from({ length: WORKERS }, worker));
    return { broken, points: last };
}

function lostIn(then, before, after) {
    if (then.died || then.refused) {
        return { lost: 'data', saw: `the app does not open: ${then.message ?? then.stderr}` };
    }
    if (dataOf(then) !== dataOf(before) && dataOf(then) !== dataOf(after)) {
        return { lost: 'data', saw: songsOf(then) };
    }
    return settingsOf(then) === settingsOf(before) ? null : { lost: 'settings', saw: 'backups or task sharing switched off' };
}

const SWAPPING = /^(rmSync \/injust-releases\.sqlite-(wal|shm)|renameSync \/restore-<time>\.sqlite)$/u;
const OPENING = /^(mkdirSync|PRAGMA (journal_mode|synchronous|foreign_keys|busy_timeout))/u;
const whileSwapping = ({ step }) => SWAPPING.test(step);
const whileReadingSettings = ({ step, nth, lost }) => lost === 'settings' && OPENING.test(step) && nth <= 2;
const told = (entries) => entries.map(({ how, lost, saw }) => `${how} -> ${lost} lost: ${saw}`).sort();

let stopped;
const stops = () => (stopped ??= stopEverywhere());

it('a restore stopped anywhere leaves the old data or the export, with this install’s backup and sharing settings', async () => {
    const { broken, points } = await stops();
    expect(points).toBeGreaterThan(60);
    expect(told(broken.filter((entry) => !whileSwapping(entry) && !whileReadingSettings(entry)))).toEqual([]);
});

it('KNOWN R1 still there: stopping between removing the old database and renaming the new one loses the data', async () => {
    const { broken } = await stops();
    stillBroken('R1', told(broken.filter(whileSwapping)));
});

it('KNOWN R2 still there: a failed read of the old database switches backups or sharing off', async () => {
    const { broken } = await stops();
    stillBroken('R2', told(broken.filter(whileReadingSettings)));
});

it('KNOWN R3 still there: a damaged database is set aside without the changes in its write-ahead log', async () => {
    const userData = copyOf('crashed');
    expect(readFileSync(`${userData}/injust-releases.sqlite-wal`).length).toBeGreaterThan(0);
    const file = openSync(`${userData}/injust-releases.sqlite`, 'r+');
    writeSync(file, Buffer.alloc(4096, 7), 0, 4096, 0);
    closeSync(file);
    askFor(userData, chosen);
    expect(songsOf(await start(userData))).toBe('In the export');
    const files = readdirSync(userData);
    expect(files.filter((name) => /corrupt-.*\.sqlite$/u.test(name))).toHaveLength(1);
    stillBroken('R3', files.some((name) => /corrupt-.*-wal$/u.test(name)) ? [] : [`left in the data folder: ${files.join(', ')}`]);
});
