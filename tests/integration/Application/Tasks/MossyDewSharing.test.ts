import { existsSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TaskFeed } from '../../../../src/contract/taskFeed';
import { JOURNAL_MAX_BYTES } from '../../../../src/main/Infrastructure/System/NodeJournalReader';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';
import { createTempDir, type TempDir } from '../../../support/TempDir';

const NOW = '2027-07-01T09:00:00+02:00';
const TOKEN = 'mossydew-token-4f1c';
const EPOCH = 'mdEpoch1';

interface Received {
    readonly method: string;
    readonly path: string;
    readonly authorization: string | undefined;
    readonly body: string;
}

class FakeMossyDew {
    readonly received: Received[] = [];
    journal: (instance: string) => { status: number; body: string; headers?: Record<string, string> } = () => ({ status: 200, body: '' });
    private readonly server: Server;

    constructor() {
        this.server = createServer((request, response) => {
            void this.answer(request, response);
        });
    }

    async start(): Promise<string> {
        await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
        return `http://127.0.0.1:${String((this.server.address() as AddressInfo).port)}`;
    }

    async stop(): Promise<void> {
        if (!this.server.listening) {
            return;
        }
        this.server.closeAllConnections();
        await new Promise<void>((resolve) =>
            this.server.close(() => {
                resolve();
            }),
        );
    }

    feeds(): TaskFeed[] {
        return this.received.filter((request) => request.method === 'PUT').map((request) => JSON.parse(request.body) as TaskFeed);
    }

    private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
        const chunks: Buffer[] = [];
        for await (const chunk of request) {
            chunks.push(chunk as Buffer);
        }
        const received = {
            method: request.method ?? '',
            path: request.url ?? '',
            authorization: request.headers.authorization,
            body: Buffer.concat(chunks).toString('utf8'),
        };
        this.received.push(received);
        if (received.authorization !== `Bearer ${TOKEN}`) {
            response.writeHead(401).end();
            return;
        }
        if (received.method === 'PUT' && received.path === '/integrations/injust/feed') {
            response.writeHead(204).end();
            return;
        }
        if (received.method === 'GET' && received.path === '/integrations/injust/journal') {
            const instance = this.feeds().at(-1)?.instance ?? '';
            const answer = this.journal(instance);
            response.writeHead(answer.status, { 'Content-Type': 'application/json', ...answer.headers }).end(answer.body);
            return;
        }
        response.writeHead(404).end();
    }
}

const journalOf = (instance: string, events: { seq: number; item: string; type: string; at: string }[]): string =>
    JSON.stringify({
        format: 'injust-releases/sp-journal',
        version: 1,
        epoch: EPOCH,
        plugin: 'mossydew',
        sp: '',
        writtenAt: '2027-07-01T07:10:00.000Z',
        feedSeen: { instance, seq: 1, at: '2027-07-01T07:05:00.000Z' },
        events: events.map((event) => ({ ...event, instance })),
    });

describe('MossyDew task sharing over HTTP (T14–T17)', () => {
    let dir: TempDir;
    let app: TestKernel;
    let studio: Studio;
    let mossydew: FakeMossyDew;
    let url: string;
    let single: string;

    beforeEach(async () => {
        dir = createTempDir();
        mossydew = new FakeMossyDew();
        url = await mossydew.start();
        app = TestKernel.boot({ now: NOW, userDataDir: dir.join('userData'), spBridgeDir: dir.join('bridge') });
        studio = new Studio(app);
        const song = await studio.createSong('Life’s So Fucked Up');
        single = await studio.createRelease('Life’s So Fucked Up', 'single', '2027-07-30');
        await studio.addTrack(single, song);
    });

    afterEach(async () => {
        app.close();
        await mossydew.stop();
        dir.dispose();
    });

    const switchOn = (token = TOKEN) => app.invoke('configure-task-sharing', { enabled: true, target: 'mossydew', url: `${url}/`, token });

    it('T14 PUTs the same task feed to MossyDew with the token, writes no task file and keeps the token sealed', async () => {
        const envelope = await switchOn();
        expect(envelope.ok).toBe(true);
        expect(mossydew.received).toEqual([
            expect.objectContaining({ method: 'PUT', path: '/integrations/injust/feed', authorization: `Bearer ${TOKEN}` }) as unknown,
        ]);
        const [feed] = mossydew.feeds();
        expect(feed).toMatchObject({ format: 'injust-releases/task-feed', version: 1, seq: 1, state: 'on' });
        expect(feed?.open.some((item) => item.title === 'Cover reveal: Life’s So Fucked Up')).toBe(true);
        expect(existsSync(dir.join('userData', 'super-productivity'))).toBe(false);
        const settings = await app.data('show-settings', {});
        expect(settings.taskSharing).toMatchObject({
            enabled: true,
            target: 'mossydew',
            mossydewUrl: url,
            tokenStored: true,
            lastError: null,
        });
        expect(JSON.stringify(settings)).not.toContain(TOKEN);
        expect(JSON.stringify(app.kernel.database.all('SELECT * FROM task_sharing'))).not.toContain(TOKEN);
    });

    it('T6 applies MossyDew’s journal once, and the next feed acknowledges it', async () => {
        await switchOn();
        const cover = await studio.planStep(single, 'cover_reveal');
        mossydew.journal = (instance) => ({
            status: 200,
            body: journalOf(instance, [{ seq: 1, item: `step:${cover.id}`, type: 'done', at: '2027-07-01T06:30:00.000Z' }]),
        });
        expect(await app.kernel.handlers.applyTaskJournal.handle()).toEqual({ applied: 1, refused: 0, acknowledged: 1 });
        expect(await app.kernel.handlers.applyTaskJournal.handle()).toEqual({ applied: 0, refused: 0, acknowledged: 0 });
        expect((await studio.planStep(single, 'cover_reveal')).status).toBe('done');
        expect(await app.kernel.handlers.publishTaskFeed.attempt()).toMatchObject({ error: null });
        expect(mossydew.feeds().at(-1)?.journal).toMatchObject({ epoch: EPOCH, appliedThrough: 1 });
        expect((await app.data('show-settings', {})).taskSharing).toMatchObject({
            lastSeenAt: '2027-07-01T07:05:00.000Z',
            journalIssue: null,
        });
    });

    it('T16 a refused token keeps sharing off and says so; a refused journal read is shown too', async () => {
        const refused = await switchOn('wrong-token');
        expect(refused.ok ? null : refused.error.type).toBe('tasks.mossydew_token_refused');
        expect((await app.data('show-settings', {})).taskSharing).toMatchObject({
            enabled: false,
            lastError: 'tasks.mossydew_token_refused',
        });
        expect(JSON.stringify(app.logger.errors, (_key, value: unknown) => (value instanceof Error ? value.stack : value))).not.toContain(
            'wrong-token',
        );
        await switchOn();
        app.kernel.database.exec(`UPDATE task_sharing SET mossydew_token = 'sealed:${Buffer.from('wrong-token').toString('base64')}'`);
        await app.kernel.handlers.applyTaskJournal.handle();
        expect((await app.data('show-settings', {})).taskSharing.journalIssue).toBe('token_refused');
    });

    it('T5 ignores a journal over 4 MB and never follows a redirect', async () => {
        await switchOn();
        const cover = await studio.planStep(single, 'cover_reveal');
        mossydew.journal = (instance) => ({
            status: 200,
            body: journalOf(instance, [{ seq: 1, item: `step:${cover.id}`, type: 'done', at: '2027-07-01T06:30:00.000Z' }]).replace(
                '"plugin"',
                `"padding":"${'x'.repeat(JOURNAL_MAX_BYTES)}","plugin"`,
            ),
        });
        expect(await app.kernel.handlers.applyTaskJournal.handle()).toEqual({ applied: 0, refused: 0, acknowledged: 0 });
        mossydew.journal = () => ({ status: 302, body: '', headers: { Location: `${url}/elsewhere` } });
        await app.kernel.handlers.applyTaskJournal.handle();
        expect((await app.data('show-settings', {})).taskSharing.journalIssue).toBe('unreachable');
        expect(mossydew.received.some((request) => request.path === '/elsewhere')).toBe(false);
        expect((await studio.planStep(single, 'cover_reveal')).status).toBe('todo');
    });

    it('T17 records a MossyDew it cannot reach and never blocks', async () => {
        await switchOn();
        await mossydew.stop();
        const attempt = await app.kernel.handlers.publishTaskFeed.attempt();
        expect(attempt?.error?.key).toBe('tasks.mossydew_unreachable');
        await app.kernel.handlers.applyTaskJournal.handle();
        expect((await app.data('show-settings', {})).taskSharing).toMatchObject({
            enabled: true,
            lastError: 'tasks.mossydew_unreachable',
            journalIssue: 'unreachable',
        });
        await studio.setStep(single, 'cover_reveal', 'done');
    });

    it('T15 switching target pauses the other side first and keeps the instance', async () => {
        await app.data('configure-task-sharing', { enabled: true });
        const file = (): TaskFeed => JSON.parse(readFileSync(dir.join('userData', 'super-productivity', 'tasks.json'), 'utf8')) as TaskFeed;
        const instance = file().instance;
        await switchOn();
        expect(file()).toMatchObject({ state: 'paused', instance });
        expect(mossydew.feeds().at(-1)).toMatchObject({ state: 'on', instance });
        await app.data('configure-task-sharing', { enabled: true, target: 'super_productivity' });
        expect(mossydew.feeds().at(-1)).toMatchObject({ state: 'paused', instance });
        expect(file()).toMatchObject({ state: 'on', instance });
        const refused = await app.invoke('configure-task-sharing', { enabled: true, target: 'mossydew', url: 'http://example.com' });
        expect(refused.ok ? null : refused.error.type).toBe('tasks.invalid_mossydew_url');
        expect(file()).toMatchObject({ state: 'on', instance });
    });
});
