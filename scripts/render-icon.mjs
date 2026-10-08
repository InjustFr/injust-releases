import { app, BrowserWindow } from 'electron';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(root, 'build', 'icon.svg'), 'utf8');
const iconset = join(root, 'build', 'icon.iconset');
const SIZE = 1024;
const OUTPUTS = [
    ['icon_16x16.png', 16],
    ['icon_16x16@2x.png', 32],
    ['icon_32x32.png', 32],
    ['icon_32x32@2x.png', 64],
    ['icon_128x128.png', 128],
    ['icon_128x128@2x.png', 256],
    ['icon_256x256.png', 256],
    ['icon_256x256@2x.png', 512],
    ['icon_512x512.png', 512],
    ['icon_512x512@2x.png', 1024],
];

const scratch = mkdtempSync(join(tmpdir(), 'injust-icon-'));
app.setPath('userData', scratch);
app.disableHardwareAcceleration();
process.on('exit', () => {
    rmSync(scratch, { recursive: true, force: true });
});

app.whenReady().then(async () => {
    const window = new BrowserWindow({
        width: SIZE,
        height: SIZE,
        show: false,
        transparent: true,
        frame: false,
        backgroundColor: '#00000000',
        webPreferences: { offscreen: true },
    });
    const page = `<!doctype html><html><body style="margin:0;background:transparent">${svg}</body></html>`;
    await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(page)}`);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const image = await new Promise((resolve) => {
        window.webContents.on('paint', (_event, _dirty, frame) => {
            const size = frame.getSize();
            if (size.width >= SIZE && size.height >= SIZE && !frame.isEmpty()) {
                resolve(frame);
            }
        });
        window.webContents.invalidate();
    });
    mkdirSync(iconset, { recursive: true });
    for (const [name, size] of OUTPUTS) {
        writeFileSync(join(iconset, name), image.resize({ width: size, height: size, quality: 'best' }).toPNG());
    }
    app.quit();
});
