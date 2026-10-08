import { describe, expect, it } from 'vitest';
import { InvalidVersion } from '../../../../src/main/Domain/Library/Exception/InvalidVersion';
import { KindNotAllowedHere } from '../../../../src/main/Domain/Library/Exception/KindNotAllowedHere';
import { FileLink } from '../../../../src/main/Domain/Library/FileLink';
import { FileKind } from '../../../../src/main/Domain/Library/FileKind';
import { LibraryRoot } from '../../../../src/main/Domain/Library/LibraryRoot';
import { LinkLocation } from '../../../../src/main/Domain/Library/LinkLocation';
import { LinkTargetType, type LinkTarget } from '../../../../src/main/Domain/Library/LinkTarget';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { NOW } from '../../../support/SongFixtures';

const music = LibraryRoot.create(newId(), 'Music', '/Users/louis/Music/Injust', 0, NOW);
const roots = new Map([[music.id(), music]]);
const song = { type: LinkTargetType.Song, id: newId<'Song'>() };
const stage = { type: LinkTargetType.Stage, id: newId<'Stage'>() };

const link = (path: string, kind: FileKind = FileKind.Mix, target: LinkTarget = song): FileLink =>
    FileLink.create(newId(), LinkLocation.of(path, [music]), false, kind, target, null, NOW);

describe('FileLink', () => {
    it('stores a path inside a root as relative to it, and any other path as absolute (F5)', () => {
        expect(link('/Users/louis/Music/Injust/Break Me/Mix.wav').location()).toEqual({
            kind: 'rooted',
            rootId: music.id(),
            relativePath: 'Break Me/Mix.wav',
        });
        expect(link('/Volumes/Drive/Mix.wav').location()).toEqual({ kind: 'absolute', absolutePath: '/Volumes/Drive/Mix.wav' });
        expect(LinkLocation.of('/Users/louis/Music/Injust', [music])).toEqual({ kind: 'rooted', rootId: music.id(), relativePath: '.' });
        expect(LinkLocation.resolve(link('/Users/louis/Music/Injust/A.wav').location(), roots)).toBe('/Users/louis/Music/Injust/A.wav');
    });

    it('refuses a kind that is not allowed on its target (F3)', () => {
        expect(() => link('/Volumes/Master.wav', FileKind.Master, stage)).toThrow(KindNotAllowedHere);
        const mix = link('/Volumes/Mix.wav', FileKind.Mix, stage);
        expect(() => {
            mix.reclassify(FileKind.Master);
        }).toThrow(KindNotAllowedHere);
        expect(() => {
            mix.retarget({ type: LinkTargetType.Release, id: newId() });
        }).toThrow(KindNotAllowedHere);
        mix.retarget(song);
        mix.reclassify(FileKind.Master);
        expect([mix.kind(), mix.target()]).toEqual([FileKind.Master, song]);
    });

    it('turns an absolute link into a rooted one and back (L3, L4)', () => {
        const absolute = link('/Users/louis/Nextcloud/Injust/Cover.png', FileKind.Visual);
        const nextcloud = LibraryRoot.create(newId(), 'Nextcloud', '/Users/louis/Nextcloud/Injust', 1, NOW);
        absolute.rebase(nextcloud, '/Users/louis/Nextcloud/Injust/Cover.png');
        expect(absolute.location()).toEqual({ kind: 'rooted', rootId: nextcloud.id(), relativePath: 'Cover.png' });
        expect(absolute.rootId()).toBe(nextcloud.id());
        absolute.rebase(null, '/Users/louis/Nextcloud/Injust/Cover.png');
        expect(absolute.location()).toEqual({ kind: 'absolute', absolutePath: '/Users/louis/Nextcloud/Injust/Cover.png' });
        expect(absolute.rootId()).toBeNull();
    });

    it('relinks to another path and keeps its kind, label, version and target (F8)', () => {
        const mix = FileLink.create(newId(), LinkLocation.absolute('/Volumes/Old/Mix 2.wav'), false, FileKind.Mix, song, 2, NOW);
        mix.relabel('  Mix   two ');
        mix.relink(LinkLocation.in(music, '/Users/louis/Music/Injust/Mix 2'), true);
        expect(mix.toState()).toMatchObject({
            kind: FileKind.Mix,
            label: 'Mix two',
            version: 2,
            target: song,
            isDirectory: true,
            location: { kind: 'rooted', relativePath: 'Mix 2' },
        });
        expect(mix.isAt(LinkLocation.in(music, '/Users/louis/Music/Injust/Mix 2'))).toBe(true);
        mix.relabel('   ');
        expect(mix.label()).toBeNull();
    });

    it('numbers versions from 1 to 999', () => {
        const master = link('/Volumes/Master.wav', FileKind.Master);
        master.numbered(3);
        expect(master.version()).toBe(3);
        master.numbered(null);
        expect(master.version()).toBeNull();
        expect(() => {
            master.numbered(0);
        }).toThrow(InvalidVersion);
    });

    it('round-trips its state', () => {
        const mix = link('/Users/louis/Music/Injust/Mix.wav');
        expect(FileLink.restore(mix.toState()).toState()).toEqual(mix.toState());
    });
});
