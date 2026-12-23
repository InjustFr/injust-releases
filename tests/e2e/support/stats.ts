import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { launch, mainWindow, type Sandbox } from './app';

export const STATS_NOW = '2027-10-22T09:00:00+02:00';

const BOM = '﻿';
const DAY_MS = 86_400_000;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const dayOf = (iso: string, offset: number): string =>
    new Date(Date.parse(`${iso}T00:00:00Z`) + offset * DAY_MS).toISOString().slice(0, 10);

const metaTime = (iso: string, time: string): string => {
    const [year = '', month = '', day = ''] = iso.split('-');
    return `${month}/${day}/${year} ${time}`;
};

const tiktokDay = (iso: string): string => {
    const [, month = '1', day = '1'] = iso.split('-');
    return `${MONTHS[Number(month) - 1] ?? 'January'} ${String(Number(day))}`;
};

const quote = (value: string): string => `"${value.replaceAll('"', '""')}"`;

export interface PlannedVideo {
    day: string;
    song: string | null;
}

const PLAN_NOW = '2027-08-27T09:00:00+02:00';
const FILE_END = '2027-10-17';

const caption = (video: PlannedVideo): string => (video.song === null ? 'New video, out now' : `${video.song}, out now 🔴 link in bio`);

export async function plannedVideos(sandbox: Sandbox): Promise<PlannedVideo[]> {
    const app = await launch(sandbox, { now: PLAN_NOW });
    try {
        const page = await mainWindow(app);
        const view = await page.evaluate(async () => {
            const envelope = await window.injust.invoke('show-publishing', {});
            return envelope.ok ? envelope.data : null;
        });
        const posts = view === null ? [] : [...view.missed, ...view.late, ...view.posts];
        return posts
            .filter((post) => post.day <= FILE_END)
            .map((post) => ({ day: post.day, song: post.song?.title ?? null }))
            .sort((a, b) => a.day.localeCompare(b.day));
    } finally {
        await app.close();
    }
}

export interface StatsFiles {
    dir: string;
    instagram: string;
    songs: string;
    audience: string;
    tiktok: string;
    xlsx: string;
}

function instagram(dir: string, videos: readonly PlannedVideo[]): string {
    const header =
        '"Post ID","Account ID","Account username","Account name",Description,"Duration (sec)","Publish time",Permalink,"Post type","Data comment",Date,Views,Reach,Likes,Shares,Follows,Comments,Saves';
    const rows: string[] = [];
    let id = 1;
    const row = (day: string, time: string, text: string, type: string, views: number): void => {
        const n = String(id).padStart(3, '0');
        rows.push(
            [
                `18000000000000${n}`,
                '17800000000000099',
                'sandbox.artist',
                'Sandbox Artist',
                quote(text),
                type === 'IG reel' ? '24' : '',
                metaTime(day, time),
                `https://www.instagram.com/reel/SANDBOX${n}/`,
                type,
                '',
                'Lifetime',
                String(views),
                String(Math.round(views * 0.7)),
                String(Math.round(views / 20)),
                String(Math.round(views / 45)),
                String(Math.round(views / 300)),
                String(Math.round(views / 90)),
                String(Math.round(views / 30)),
            ].join(','),
        );
        id += 1;
    };
    videos.forEach((video, index) => {
        row(video.day, '18:02', caption(video), 'IG reel', 900 + ((index * 137) % 2400));
    });
    row('2027-10-09', '21:40', 'Late night in the studio, no spoilers', 'IG reel', 1203);
    row('2027-10-09', '22:15', 'One more take before bed', 'IG reel', 640);
    row('2027-10-12', '12:00', 'Cover art, in print', 'IG image', 420);
    const path = join(dir, 'Jul-01-2027_Oct-17-2027_1234567890123456.csv');
    writeFileSync(path, `${BOM}${header}\n${rows.join('\n')}\n`);
    return path;
}

function songs(dir: string): string {
    const lines = [
        'song,listeners,streams,saves,release_date',
        `${quote('Life’s So Fucked Up')},1980,3412,288,2027-07-30`,
        `${quote('She Needs Help')},1478,2217,118,2027-09-17`,
        `${quote('Never Good Enough')},902,1310,74,2027-09-17`,
        `${quote('Darkest Memories')},412,598,31,2023-03-10`,
        `${quote('Untitled Demo (rough)')},40,61,2,2027-01-15`,
    ];
    const path = join(dir, 'injust-songs-28day.csv');
    writeFileSync(path, `${BOM}${lines.join('\n')}\n`);
    return path;
}

function audience(dir: string): string {
    const lines = ['date,listeners,monthly listeners,streams,playlist adds,saves,followers'];
    let followers = 410;
    for (let offset = 0; offset <= 111; offset += 1) {
        const day = dayOf('2027-07-01', offset);
        followers += offset % 3 === 0 ? 2 : 1;
        if (day >= '2027-09-05' && day <= '2027-09-07') {
            continue;
        }
        const streams = 80 + ((offset * 53) % 140) + (day >= '2027-07-30' && day <= '2027-08-26' ? 120 : 0);
        lines.push(
            [day, String(40 + (offset % 30)), String(1800 + offset * 4), String(streams), '2', String(offset % 9), String(followers)].join(
                ',',
            ),
        );
    }
    const path = join(dir, 'injust-audience-timeline.csv');
    writeFileSync(path, `${BOM}${lines.join('\n')}\n`);
    return path;
}

function tiktok(dir: string, videos: readonly PlannedVideo[]): string {
    const lines = ['"Time","Video title","Video link","Post time","Total likes","Total comments","Total shares","Total views"'];
    videos.forEach((video, index) => {
        const views = 600 + ((index * 211) % 1900);
        lines.push(
            [
                quote('October 18'),
                quote(video.song === null ? 'New video' : `${video.song} #altrock`),
                quote(`https://www.tiktok.com/@sandbox.artist/video/75000000000000${String(index + 1).padStart(5, '0')}`),
                quote(tiktokDay(video.day)),
                quote(String(Math.round(views / 25))),
                quote(String(Math.round(views / 200))),
                quote(String(Math.round(views / 60))),
                quote(String(views)),
            ].join(','),
        );
    });
    const path = join(dir, 'Content.csv');
    writeFileSync(path, `${BOM}${lines.join('\n')}\n`);
    return path;
}

export function writeStatsFiles(sandbox: Sandbox, videos: readonly PlannedVideo[]): StatsFiles {
    const dir = join(sandbox.root, 'Downloads');
    mkdirSync(dir, { recursive: true });
    const xlsx = join(dir, 'Content.xlsx');
    writeFileSync(xlsx, Buffer.from('PK\u0003\u0004 not a workbook'));
    return { dir, instagram: instagram(dir, videos), songs: songs(dir), audience: audience(dir), tiktok: tiktok(dir, videos), xlsx };
}

export const statsPaths = (files: StatsFiles): string[] => [files.instagram, files.songs, files.audience, files.tiktok, files.xlsx];

export function fingerprint(paths: readonly string[]): string[] {
    return paths.map((path) => createHash('sha256').update(readFileSync(path)).digest('hex'));
}

export async function openStatsApp(sandbox: Sandbox): Promise<{ app: ElectronApplication; page: Page }> {
    const app = await launch(sandbox, { now: STATS_NOW });
    return { app, page: await mainWindow(app) };
}

export async function clickMenuLabel(app: ElectronApplication, label: string): Promise<void> {
    await app.evaluate(({ Menu }, wanted) => {
        const find = (items: Electron.MenuItem[]): Electron.MenuItem | undefined => {
            for (const item of items) {
                if (item.label === wanted) {
                    return item;
                }
                const submenu = item.submenu as Electron.Menu | null | undefined;
                const inner = submenu ? find(submenu.items) : undefined;
                if (inner !== undefined) {
                    return inner;
                }
            }
            return undefined;
        };
        const item = find(Menu.getApplicationMenu()?.items ?? []);
        if (!item?.enabled) {
            throw new Error(`No enabled menu item ${wanted}`);
        }
        item.click.call(item);
    }, label);
}

export async function tickPostedBut(page: Page, keep: number): Promise<void> {
    await page.evaluate(async (left) => {
        const envelope = await window.injust.invoke('show-stats', {});
        if (!envelope.ok) {
            return;
        }
        const keys = new Map(envelope.data.postedNotTicked.map((entry) => [entry.post.key, entry.post]));
        const posts = [...keys.values()];
        for (const post of posts.slice(0, Math.max(0, posts.length - left))) {
            if (post.step === null) {
                await window.injust.invoke('set-post-status', { key: post.key, status: 'done' });
            } else {
                await window.injust.invoke('set-step-status', { stepId: post.step.id, status: 'done' });
            }
        }
    }, keep);
}
