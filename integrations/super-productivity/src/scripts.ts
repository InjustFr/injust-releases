export const STAT_SCRIPT = `const fs = require('fs');
const path = require('path');
const os = require('os');
const parts = args[0];
if (!Array.isArray(parts) || parts.some((part) => typeof part !== 'string' || part === '..' || part.includes('/'))) {
    return null;
}
try {
    const stats = fs.statSync(path.join(os.homedir(), ...parts));
    return stats.isFile() ? { size: stats.size, mtimeMs: stats.mtimeMs } : null;
} catch (error) {
    return null;
}`;

export const READ_SCRIPT = `const fs = require('fs');
const path = require('path');
const os = require('os');
const parts = args[0];
if (!Array.isArray(parts) || parts.some((part) => typeof part !== 'string' || part === '..' || part.includes('/'))) {
    return null;
}
let fd = null;
try {
    fd = fs.openSync(path.join(os.homedir(), ...parts), fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    const stats = fs.fstatSync(fd);
    if (!stats.isFile() || stats.size > 4194304) {
        return null;
    }
    const text = fs.readFileSync(fd, 'utf8');
    return text.length > 4194304 ? null : text;
} catch (error) {
    return null;
} finally {
    if (fd !== null) {
        fs.closeSync(fd);
    }
}`;

export const WRITE_ATOMIC_SCRIPT = `const fs = require('fs');
const path = require('path');
const os = require('os');
const parts = args[0];
const name = args[1];
const text = args[2];
const suffix = args[3];
const safe = (part) => typeof part === 'string' && part.length > 0 && part !== '..' && !part.includes('/');
if (!Array.isArray(parts) || !parts.every(safe) || !safe(name) || !safe(suffix) || typeof text !== 'string') {
    return false;
}
const dir = path.join(os.homedir(), ...parts);
const part = path.join(dir, '.' + name + '.' + suffix + '.part');
try {
    fs.mkdirSync(dir, { recursive: true });
    if (!fs.lstatSync(dir).isDirectory()) {
        return false;
    }
} catch (error) {
    return false;
}
try {
    fs.writeFileSync(part, text, { encoding: 'utf8', flag: 'wx' });
    fs.renameSync(part, path.join(dir, name));
    return true;
} catch (error) {
    try {
        fs.rmSync(part, { force: true });
    } catch (ignored) {
        return false;
    }
    return false;
}`;

export const NODE_SCRIPTS: readonly string[] = [STAT_SCRIPT, READ_SCRIPT, WRITE_ATOMIC_SCRIPT];

export const FEED_PATH: readonly string[] = ['Library', 'Application Support', 'Injust Releases', 'super-productivity', 'tasks.json'];
export const BRIDGE_PATH: readonly string[] = ['Library', 'Application Support', 'injust-releases-sp'];
