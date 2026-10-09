import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { MediaFixtures } from '../../support/MediaFixtures';
import { call } from './helpers';
import type { DemoIds } from './demo';

export interface SheetPeople {
    self: string;
    mastering: string;
}

export async function seedSheet(page: Page, root: string, ids: DemoIds): Promise<SheetPeople> {
    const media = new MediaFixtures(join(root, 'library'));
    await call(page, 'edit-artist-identity', { artistName: 'injust', labelName: null });
    await call(page, 'create-contributor', {
        creditedName: 'Louis Example',
        legalName: 'Louis Example',
        isSelf: true,
        sacemMember: true,
        ipi: '00123456789',
        coad: '123456',
    });
    await call(page, 'create-contributor', {
        creditedName: 'Mastering Person',
        legalName: null,
        isSelf: false,
        sacemMember: false,
        ipi: null,
        coad: null,
    });
    const people = await call(page, 'list-contributors', {});
    const self = people.contributors.find((person) => person.isSelf)?.id ?? '';
    const mastering = people.contributors.find((person) => !person.isSelf)?.id ?? '';
    const credits = {
        writers: [{ contributorId: self, lyrics: true, music: true, shareBp: 10000 }],
        credits: [
            { contributorId: self, role: 'producer' as const, instrument: null },
            { contributorId: self, role: 'performer' as const, instrument: 'Vocals' },
            { contributorId: self, role: 'performer' as const, instrument: 'Guitar' },
            { contributorId: mastering, role: 'mastering_engineer' as const, instrument: null },
        ],
    };
    await call(page, 'set-song-credits', { songId: ids.songs.lsfu, ...credits });
    await call(page, 'set-song-credits', { songId: ids.songs.snh, ...credits });
    const cover = media.jpeg('Untitled EP/cover v4.jpg', 3000, 3000, 3);
    const linked = await call(page, 'link-files', { target: { type: 'release', id: ids.ep }, paths: [cover], kind: 'artwork' });
    await call(page, 'choose-cover', { releaseId: ids.ep, linkId: linked.linked[0]?.id ?? '' });
    const master = media.wav('Life’s So Fucked Up/LSFU Master 2.wav', { rate: 44100, bits: 24, channels: 2, seconds: 252 });
    const masters = await call(page, 'link-files', { target: { type: 'song', id: ids.songs.lsfu }, paths: [master], kind: 'master' });
    await call(page, 'choose-final-master', { songId: ids.songs.lsfu, linkId: masters.linked[0]?.id ?? null });
    await call(page, 'edit-song-lyrics', { songId: ids.songs.lsfu, lyrics: '[Chorus]\nLife’s so fucked up\nAnd I don’t mind' });
    await call(page, 'edit-song-metadata', {
        songId: ids.songs.lsfu,
        versionLabel: null,
        language: 'fr',
        explicit: null,
        instrumental: false,
        previewStartSeconds: null,
        iswc: null,
        publisher: null,
        followPhono: false,
    });
    return { self, mastering };
}

export async function completeSingle(page: Page, root: string, ids: DemoIds): Promise<void> {
    const media = new MediaFixtures(join(root, 'library'));
    await call(page, 'edit-release-genres', { releaseId: ids.single, genre: 'Alternative', subgenre: 'Rock' });
    await call(page, 'edit-artist-identity', { artistName: 'injust', labelName: 'Injust Records' });
    const single = await call(page, 'show-release', { id: ids.single });
    await call(page, 'edit-release', { id: ids.single, title: single.title, upc: '036000291452', notes: null, tone: single.tone });
    const cover = media.jpeg('LSFU/LSFU cover.jpg', 3000, 3000, 3);
    const linked = await call(page, 'link-files', { target: { type: 'release', id: ids.single }, paths: [cover], kind: 'artwork' });
    await call(page, 'choose-cover', { releaseId: ids.single, linkId: linked.linked[0]?.id ?? '' });
    await call(page, 'edit-song-metadata', {
        songId: ids.songs.lsfu,
        versionLabel: null,
        language: 'fr',
        explicit: true,
        instrumental: false,
        previewStartSeconds: 65,
        iswc: null,
        publisher: null,
        followPhono: false,
    });
    await call(page, 'edit-song-lyrics', { songId: ids.songs.lsfu, lyrics: 'Life’s so fucked up\nAnd I don’t mind' });
    const song = await call(page, 'show-song', { id: ids.songs.lsfu });
    await call(page, 'edit-song', {
        id: song.id,
        title: song.title,
        bpm: song.bpm,
        key: song.key,
        tuning: song.tuning,
        durationSeconds: 252,
        isrc: 'FRX202700001',
        notes: song.notes,
    });
}
