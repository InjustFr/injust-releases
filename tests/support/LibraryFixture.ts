import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, statSync, utimesSync } from 'node:fs';
import { join, relative } from 'node:path';
import { AudioFixtures } from './AudioFixtures';

export interface FileFingerprint {
    sha256: string;
    size: number;
    mtimeMs: number;
}

const DAY = 24 * 60 * 60;
const BASE = Date.UTC(2026, 2, 1) / 1000;

export class LibraryFixture {
    readonly music: string;
    readonly nextcloud: string;
    readonly backup: string;

    constructor(readonly home: string) {
        this.music = join(home, 'Music', 'Injust');
        this.nextcloud = join(home, 'Nextcloud', 'Injust');
        this.backup = join(this.nextcloud, 'injust-releases-backup');
    }

    static build(home: string): LibraryFixture {
        const fixture = new LibraryFixture(home);
        fixture.buildMusic();
        fixture.buildNextcloud();
        return fixture;
    }

    path(...parts: string[]): string {
        return join(this.home, ...parts);
    }

    touch(path: string, daysAfterBase: number): string {
        const time = BASE + daysAfterBase * DAY;
        utimesSync(path, time, time);
        return path;
    }

    logicProject(path: string, alternatives: Record<string, number>, packageDay = 0): string {
        for (const [name, day] of Object.entries(alternatives)) {
            const data = AudioFixtures.text(join(path, 'Alternatives', name, 'ProjectData'), `project ${name}`);
            this.touch(data, day);
        }
        AudioFixtures.text(join(path, 'Resources', 'ProjectInformation.plist'), 'plist');
        this.touch(path, packageDay);
        return path;
    }

    fingerprints(): Map<string, FileFingerprint> {
        const prints = new Map<string, FileFingerprint>();
        const visit = (folder: string): void => {
            for (const entry of readdirSync(folder, { withFileTypes: true })) {
                const path = join(folder, entry.name);
                if (entry.isDirectory()) {
                    visit(path);
                } else {
                    const stat = statSync(path);
                    prints.set(relative(this.home, path), {
                        sha256: createHash('sha256').update(readFileSync(path)).digest('hex'),
                        size: stat.size,
                        mtimeMs: stat.mtimeMs,
                    });
                }
            }
        };
        visit(this.home);
        return prints;
    }

    private buildMusic(): void {
        const breakMe = join(this.music, 'Break Me');
        this.logicProject(join(breakMe, 'Break Me.logicx'), { '000': 2, '001': 10 }, 1);
        AudioFixtures.text(join(breakMe, '.musicapps-project-folder'), '');
        this.touch(AudioFixtures.silentWav(join(breakMe, 'Bounces', 'Break Me - Mix 2.wav')), 3);
        this.touch(AudioFixtures.silentWav(join(breakMe, 'Bounces', 'Break Me - Mix 3.wav')), 8);
        const mp3 = AudioFixtures.text(join(breakMe, 'Bounces', 'Break Me - Mix 3.mp3'), 'mp3');
        utimesSync(mp3, BASE + 8 * DAY + 60, BASE + 8 * DAY + 60);
        this.touch(AudioFixtures.silentAiff(join(breakMe, 'Audio Files', 'Guitar take#01.aif')), 20);

        const darkAnger = join(this.music, 'Dark Anger');
        this.touch(AudioFixtures.text(join(darkAnger, 'Dark Anger idea.m4a'), 'm4a'), 4);

        this.logicProject(join(this.music, 'She needs help', 'She needs help.logicx'), { '000': 5 });
        this.logicProject(join(this.music, 'Don’t know how to live my life', 'Don’t know how to live my life.logicx'), { '000': 6 });
        this.logicProject(
            join(this.music, 'Don’t know how to live my life - mix test', 'Don’t know how to live my life - mix test.logicx'),
            { '000': 7 },
        );

        const collection = join(this.music, '01 - Album  - I’m not okay');
        this.logicProject(join(collection, '01 - Intro', 'Intro.logicx'), { '000': 1 });
        this.logicProject(join(collection, '02 - Outro', 'Outro.logicx'), { '000': 1 });

        AudioFixtures.text(join(this.music, 'Old stuff', 'notes.txt'), 'old');
        AudioFixtures.text(join(this.music, '.hidden', 'secret.wav'), 'hidden');
        this.logicProject(join(this.music, 'Loose.logicx'), { '000': 1 });
    }

    private buildNextcloud(): void {
        const release = join(this.nextcloud, 'Darkest Memories Release');
        AudioFixtures.silentWav(join(release, 'Darkest Memories - Mastering03.wav'));
        AudioFixtures.tinyPng(join(release, 'Artwork Darkest Memories v2.png'));
        AudioFixtures.tinyPng(join(release, 'photo.png'));
        AudioFixtures.silentWav(join(this.nextcloud, 'wetransfer_break-me_master02', 'Break me_Master02.wav'));
        AudioFixtures.silentWav(join(this.backup, 'Darkest Memories Release', 'Darkest Memories - Mastering09.wav'));
        mkdirSync(join(this.nextcloud, '.obsidian'), { recursive: true });
        AudioFixtures.text(join(this.nextcloud, 'notes.md'), '# Notes');
        AudioFixtures.text(join(this.nextcloud, 'Tool.app', 'Contents', 'Info.plist'), 'plist');
        AudioFixtures.text(join(this.nextcloud, 'run.command'), 'echo');
        AudioFixtures.text(join(this.nextcloud, 'cover.xcf'), 'xcf');
        AudioFixtures.text(join(this.nextcloud, 'Enregistrements téléphones', 'Enregistrement 2026-03-14.m4a'), 'm4a');
    }
}
