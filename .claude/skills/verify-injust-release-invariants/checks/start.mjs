import fs, { writeSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { FakeNative } from '../../../../tests/support/FakeNative';
import { FrozenClock } from '../../../../tests/support/FrozenClock';
import { Kernel } from '../../../../src/main/Kernel';
import { everyTable } from './tables.mjs';

const [userDataDir, stop, at] = process.argv.slice(2);
const steps = [];

function reach(name) {
    steps.push(name);
    if (steps.length !== Number(at)) {
        return;
    }
    if (stop === 'kill') {
        process.kill(process.pid, 'SIGKILL');
    }
    if (stop === 'fail') {
        throw Object.assign(new Error(`EIO: ${name}`), { code: 'EIO' });
    }
}

for (const name of ['renameSync', 'rmSync', 'unlinkSync', 'mkdirSync']) {
    const real = fs[name];
    fs[name] = (...args) => {
        reach(`${name} ${args[0].slice(userDataDir.length)}`);
        return real(...args);
    };
}
syncBuiltinESMExports();
const { exec, prepare } = DatabaseSync.prototype;
DatabaseSync.prototype.exec = function (sql) {
    reach(sql.slice(0, 40));
    return exec.call(this, sql);
};
DatabaseSync.prototype.prepare = function (sql) {
    if (sql.startsWith('VACUUM')) {
        reach('VACUUM INTO snapshot');
    }
    return prepare.call(this, sql);
};

const errors = [];
const none = () => undefined;
const boot = () =>
    Kernel.boot(
        {
            userDataDir,
            home: userDataDir,
            clock: new FrozenClock(),
            appVersion: '0.1.0',
            versions: {},
            systemLanguages: () => ['en-GB'],
            urlSchemes: { canOpen: () => false },
            logger: { info: none, error: (message) => errors.push(message) },
            licences: {},
            spBridgeDir: join(userDataDir, 'none'),
            pluginArchive: join(userDataDir, 'none.zip'),
        },
        new FakeNative(),
    );

let found;
try {
    const kernel = boot();
    const tables = everyTable(kernel.database);
    const notice = kernel.handlers.showSession.handle().bootNotice;
    found = { steps: [...steps], errors, tables, sharing: [...kernel.database.all('SELECT * FROM task_sharing'), ...kernel.database.all('SELECT * FROM mossydew_links')], notice };
    kernel.close();
} catch (error) {
    found = { steps, errors, refused: error.constructor.name, message: error.message };
}
writeSync(1, JSON.stringify(found));
