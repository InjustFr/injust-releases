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
try {
    return fs.readFileSync(path.join(os.homedir(), ...parts), 'utf8');
} catch (error) {
    return null;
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
fs.mkdirSync(dir, { recursive: true });
const part = path.join(dir, '.' + name + '.' + suffix + '.part');
fs.writeFileSync(part, text, 'utf8');
fs.renameSync(part, path.join(dir, name));
return true;`;

export const NODE_SCRIPTS: readonly string[] = [STAT_SCRIPT, READ_SCRIPT, WRITE_ATOMIC_SCRIPT];

export const FEED_PATH: readonly string[] = ['Library', 'Application Support', 'Injust Releases', 'super-productivity', 'tasks.json'];
export const BRIDGE_PATH: readonly string[] = ['Library', 'Application Support', 'injust-releases-sp'];
