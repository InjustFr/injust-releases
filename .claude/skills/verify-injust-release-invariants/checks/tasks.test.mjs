import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, it } from 'vitest';
import { COPY } from '../../../../integrations/super-productivity/src/copy';
import { Bridge, freshState, stateFrom } from '../../../../integrations/super-productivity/src/core';
import { FakeMossyDew } from '../../../../tests/support/FakeMossyDew';
import { FakePluginApi, FakeUi } from '../../../../tests/support/FakePluginApi';
import { TestKernel } from '../../../../tests/support/TestKernel';
import { SEED, randomFrom, rowsOf, stillBroken } from './world.mjs';

const MINUTE = 60_000;
const DAYS = 100;

class Desk {
    constructor() {
        this.app = TestKernel.boot({ now: '2027-07-01T09:00:00+02:00' });
        this.kernel = this.app.kernel;
        this.sp = new FakePluginApi();
        const feed = join(this.kernel.config.userDataDir, 'super-productivity', 'tasks.json');
        const journal = join(this.kernel.config.spBridgeDir, 'journal.json');
        this.files = {
            statFeed: async () => (existsSync(feed) ? { size: statSync(feed).size, mtimeMs: statSync(feed).mtimeMs } : null),
            readFeed: async () => (existsSync(feed) ? readFileSync(feed, 'utf8') : null),
            writeJournal: async (text) => {
                mkdirSync(dirname(journal), { recursive: true });
                writeFileSync(journal, text);
            },
        };
        this.saved = null;
        this.startSuperProductivity();
    }

    async open() {
        const { id } = await this.app.data('create-release', { title: 'Out soon', type: 'single', releaseOn: '2027-07-20', tone: null });
        const song = await this.app.data('create-song', { title: 'Song' });
        await this.app.data('add-track', { releaseId: id, songId: song.id });
        await this.app.data('configure-task-sharing', { enabled: true });
        await this.pluginCycle();
        this.pluginSaves();
        return Object.keys(this.state.items).filter((item) => item.startsWith('step:'));
    }

    get now() {
        return this.app.clock.now().epochMs();
    }

    pass(ms = MINUTE) {
        this.app.clock.advance(ms);
        this.sp.now = this.now;
    }

    restartInjust() {
        const { userDataDir, spBridgeDir } = this.kernel.config;
        const now = this.app.clock.now().toString();
        this.kernel.close();
        this.homes = [...(this.homes ?? []), this.app.dir];
        this.app = TestKernel.boot({ now, userDataDir, spBridgeDir });
        this.kernel = this.app.kernel;
    }

    startSuperProductivity() {
        this.state = this.saved === null ? freshState('epochA') : stateFrom(this.saved, () => 'epochB');
        this.bridge = new Bridge(this.sp, this.files, new FakeUi(), this.state, COPY.en, { sp: '17' });
    }

    tick(item) {
        this.pass();
        this.sp.tick(this.state.items[item].task);
    }

    untick(item) {
        this.pass();
        this.sp.untick(this.state.items[item].task);
    }

    async pluginCycle() {
        this.pass(1000);
        await this.bridge.cycle(this.now);
    }

    pluginSaves() {
        this.saved = JSON.stringify(this.state);
    }

    async injustReads() {
        this.pass(1000);
        return this.kernel.handlers.applyTaskJournal.handle();
    }

    async injustPublishes() {
        this.pass(1000);
        await this.kernel.handlers.publishTaskFeed.attempt();
    }

    async settle(rounds = 4) {
        for (let round = 0; round < rounds; round += 1) {
            await this.pluginCycle();
            this.pluginSaves();
            await this.injustReads();
            await this.injustPublishes();
        }
        await this.pluginCycle();
        this.pluginSaves();
    }

    async setInInjust(item, status) {
        this.pass();
        await this.app.data('set-step-status', { stepId: item.slice('step:'.length), status });
    }

    inInjust(item) {
        return rowsOf(this.app, 'plan_steps').find((row) => `step:${row.id}` === item).status;
    }

    inSuperProductivity(item) {
        const mapped = this.state.items[item];
        return mapped === undefined ? null : this.sp.task(mapped.task).isDone;
    }

    close() {
        this.app.close();
        for (const home of this.homes ?? []) {
            home.dispose();
        }
    }
}

async function atDesk(use) {
    const desk = new Desk();
    try {
        return await use(desk, await desk.open());
    } finally {
        desk.close();
    }
}

async function runDay(seed) {
    return atDesk(async (desk, items) => {
        const random = randomFrom(seed);
        const some = items.slice(0, 3);
        const wanted = new Map();
        const log = [];
        const acts = {
            tick: () => {
                const item = random.pick(some.slice(0, 2).filter((each) => desk.inSuperProductivity(each) === false));
                if (item !== undefined) {
                    desk.tick(item);
                    wanted.set(item, 'closed');
                    log.push(`tick ${item} in SP`);
                }
            },
            untick: () => {
                const item = random.pick(some.filter((each) => desk.inSuperProductivity(each) === true));
                if (item !== undefined) {
                    desk.untick(item);
                    wanted.set(item, 'open');
                    log.push(`untick ${item} in SP`);
                }
            },
            doneHere: async () => {
                const item = random.pick(some.slice(2).filter((each) => ['todo', 'in_progress'].includes(desk.inInjust(each))));
                if (item !== undefined) {
                    await desk.setInInjust(item, 'done');
                    wanted.set(item, 'closed');
                    log.push(`done ${item} in Injust`);
                }
            },
            cycle: () => desk.pluginCycle(),
            saves: () => desk.pluginSaves(),
            reads: () => desk.injustReads(),
            publishes: () => desk.injustPublishes(),
        };
        for (let step = 0; step < 25; step += 1) {
            const name = random.pick([...Object.keys(acts), 'tick', 'cycle']);
            await acts[name]();
            if (['cycle', 'saves', 'reads', 'publishes'].includes(name)) log.push(name);
        }
        await desk.settle();
        const wrong = [];
        for (const [item, state] of wanted) {
            const here = ['done', 'skipped'].includes(desk.inInjust(item)) ? 'closed' : 'open';
            const there = desk.inSuperProductivity(item) ? 'closed' : 'open';
            if (here !== state || there !== state) {
                wrong.push(`${item}: last made ${state}, is ${here} in Injust Release and ${there} in Super Productivity`);
            }
        }
        return wrong.length === 0 ? null : { wrong, log };
    });
}
it(`a tick reaches the other app once, whatever the order of cycles, saves, reads and publishes (seeds ${String(SEED)} to ${String(SEED + DAYS - 1)})`, async () => {
    for (let seed = SEED; seed < SEED + DAYS; seed += 1) {
        const broken = await runDay(seed);
        expect(broken, `seed ${String(seed)}`).toBeNull();
    }
});

it('KNOWN T1 still there: a step reopened in Injust Release is closed again by the next plugin cycle', async () => {
    await atDesk(async (desk, [item]) => {
        desk.tick(item);
        await desk.settle();
        expect(desk.inInjust(item)).toBe('done');
        await desk.setInInjust(item, 'todo');
        await desk.injustPublishes();
        expect(desk.inInjust(item)).toBe('todo');
        await desk.settle();
        stillBroken('T1', desk.inInjust(item) === 'done' ? ['ticked in SP, closed in Injust, reopened in Injust: closed again'] : []);
    });
});

it('KNOWN T2 still there: Super Productivity quitting before the plugin saves its state costs a later tick', async () => {
    await atDesk(async (desk, [first, second]) => {
        desk.tick(first);
        await desk.pluginCycle();
        desk.startSuperProductivity();
        await desk.injustReads();
        await desk.injustPublishes();
        expect(desk.inInjust(first)).toBe('done');
        desk.tick(second);
        await desk.settle();
        const lost = desk.inInjust(second) === 'todo' && desk.inSuperProductivity(second) === false;
        stillBroken('T2', lost ? ['the second tick is taken back in SP and never reaches Injust'] : []);
    });
});

const TOKEN = 'token';
const RUNS = 30;
const FAULTS = ['changes', 'project', 'batch'].flatMap((kind) => ['drop-before', 'drop-after'].map((fault) => [kind, fault]));

async function atMossyDew(use) {
    await atDesk(async (desk, items) => {
        const dew = new FakeMossyDew(TOKEN, () => desk.app.clock.now().toString());
        const url = await dew.start();
        const switchTo = (target) =>
            desk.app.data('configure-task-sharing', { enabled: true, target, ...(target === 'mossydew' ? { url, token: TOKEN } : {}) });
        const sync = async () => {
            desk.pass();
            await desk.kernel.handlers.taskSync.read();
        };
        try {
            await use({ desk, items, dew, switchTo, sync });
        } finally {
            await dew.stop();
        }
    });
}

it(`a tick made in MossyDew or Injust Release reaches the other once, whatever request fails (seeds ${String(SEED)} to ${String(SEED + RUNS - 1)})`, async () => {
    for (let seed = SEED; seed < SEED + RUNS; seed += 1) {
        await atMossyDew(async ({ desk, items, dew, switchTo, sync }) => {
            const random = randomFrom(seed);
            await switchTo('mossydew');
            const some = items.filter((item) => dew.of(item) !== null).slice(0, 3);
            const log = [];
            for (let step = 0; step < 12; step += 1) {
                const item = random.pick(some);
                const done = desk.inInjust(item) === 'done';
                const where = random.pick(['MossyDew', 'Injust Release']);
                const [kind, fault] = random.pick(FAULTS);
                desk.pass();
                if (where === 'Injust Release') {
                    await desk.setInInjust(item, done ? 'todo' : 'done');
                } else if (done) {
                    dew.untick(item);
                } else {
                    dew.tick(item);
                }
                log.push(`${done ? 'untick' : 'tick'} ${item} in ${where}, ${kind} ${fault}`);
                dew.faults.set(kind, fault);
                await sync();
                dew.faults.clear();
                await sync();
                await sync();
                const wanted = !done;
                expect(
                    { here: desk.inInjust(item), there: dew.of(item)?.done },
                    `seed ${String(seed)}\n${log.join('\n')}`,
                ).toEqual({ here: wanted ? 'done' : 'todo', there: wanted });
            }
        });
    }
});

it('an event applied from Super Productivity’s journal stays applied once across a switch to MossyDew and back', async () => {
    await atMossyDew(async ({ desk, items: [first, second], dew, switchTo, sync }) => {
        desk.tick(first);
        await desk.pluginCycle();
        desk.pluginSaves();
        await desk.injustReads();
        expect(desk.inInjust(first)).toBe('done');
        await desk.setInInjust(first, 'todo');
        await switchTo('mossydew');
        dew.tick(second);
        await sync();
        expect(desk.inInjust(second)).toBe('done');
        desk.pass(24 * 60 * MINUTE);
        await switchTo('super_productivity');
        desk.restartInjust();
        await desk.injustReads();
        expect(desk.inInjust(first)).toBe('todo');
    });
});
