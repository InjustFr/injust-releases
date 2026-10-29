import { describe, expect, it } from 'vitest';
import { FileKind, FILE_KINDS } from '../../../../src/main/Domain/Library/FileKind';
import { FileKindPolicy } from '../../../../src/main/Domain/Library/FileKindPolicy';
import { LINK_TARGET_TYPES, LinkTargetType } from '../../../../src/main/Domain/Library/LinkTarget';

describe('FileKindPolicy', () => {
    describe('where each kind can be attached (F3)', () => {
        const matrix: Record<FileKind, string> = {
            folder: 'song release plan_step shoot',
            logic_project: 'song stage',
            voice_memo: 'song stage',
            demo: 'song stage',
            mix: 'song stage plan_step',
            master: 'song',
            stems: 'song stage',
            artwork: 'release plan_step',
            visual: 'song stage release plan_step shoot',
            lyrics: 'song stage',
            notes: 'song stage release plan_step shoot',
            other: 'song stage release plan_step shoot',
        };

        it.each(FILE_KINDS)('%s', (kind) => {
            const allowed = LINK_TARGET_TYPES.filter((target) => FileKindPolicy.allows(kind, target));
            expect(allowed.join(' ')).toBe(matrix[kind]);
        });
    });

    describe('infers the kind from the path (F4)', () => {
        it.each([
            ['/Music/Injust/Break Me', true, FileKind.Folder],
            ['/Music/Injust/Break Me/Break Me.logicx', true, FileKind.LogicProject],
            ['/Applications/Tool.app', true, FileKind.Other],
            ['/Music/Injust/Break Me/Bounces/Break me_Master02.wav', false, FileKind.Master],
            ['/Music/Injust/Break Me/Bounces/Break Me - Mastering03.aif', false, FileKind.Master],
            ['/Music/Injust/Break Me/Bounces/Drum stems.wav', false, FileKind.Stems],
            ['/Music/Injust/Break Me/Bounces/Break Me - Mix 2.wav', false, FileKind.Mix],
            ['/Music/Injust/Break Me/Bounces/Break Me idea.caf', false, FileKind.Demo],
            ['/Nextcloud/Injust/Enregistrements téléphones/Riff.m4a', false, FileKind.VoiceMemo],
            ['/Nextcloud/Injust/Voice Memos/Riff.m4a', false, FileKind.VoiceMemo],
            ['/Nextcloud/Injust/Mémos vocaux/Riff.m4a', false, FileKind.VoiceMemo],
            ['/Nextcloud/Injust/Nouvel enregistrement 12.m4a', false, FileKind.VoiceMemo],
            ['/Nextcloud/Injust/New Recording 3.m4a', false, FileKind.VoiceMemo],
            ['/Nextcloud/Injust/Voice Memos/Riff.wav', false, FileKind.Demo],
            ['/Nextcloud/Injust/Cover v4.png', false, FileKind.Artwork],
            ['/Nextcloud/Injust/Pochette finale.xcf', false, FileKind.Artwork],
            ['/Nextcloud/Injust/Artwork Darkest Memories.jpg', false, FileKind.Artwork],
            ['/Nextcloud/Injust/photo shoot.jpg', false, FileKind.Visual],
            ['/Nextcloud/Injust/Rushes/Playthrough take 3.MP4', false, FileKind.Visual],
            ['/Nextcloud/Injust/Rushes/Chorus.mov', false, FileKind.Visual],
            ['/Nextcloud/Injust/Rushes/Canvas loop.m4v', false, FileKind.Visual],
            ['/Nextcloud/Injust/Paroles/Break Me.docx', false, FileKind.Lyrics],
            ['/Nextcloud/Injust/Break Me lyrics.md', false, FileKind.Lyrics],
            ['/Nextcloud/Injust/Break Me.md', false, FileKind.Notes],
            ['/Nextcloud/Injust/press kit.pdf', false, FileKind.Notes],
            ['/Nextcloud/Injust/old letter.rtf', false, FileKind.Other],
            ['/Nextcloud/Injust/budget.xlsx', false, FileKind.Other],
            ['/Nextcloud/Injust/run.command', false, FileKind.Other],
            ['/Nextcloud/Injust/README', false, FileKind.Other],
        ])('%s', (path, isDirectory, kind) => {
            expect(FileKindPolicy.guess(path, isDirectory)).toBe(kind);
        });

        it('falls back to other when the inferred kind is not allowed on the target', () => {
            expect(FileKindPolicy.infer('/Music/Break me_Master02.wav', false, LinkTargetType.Song)).toBe(FileKind.Master);
            expect(FileKindPolicy.infer('/Music/Break me_Master02.wav', false, LinkTargetType.Stage)).toBe(FileKind.Other);
            expect(FileKindPolicy.infer('/Music/Injust/Break Me', true, LinkTargetType.Stage)).toBe(FileKind.Other);
            expect(FileKindPolicy.infer('/Nextcloud/Cover.png', false, LinkTargetType.Song)).toBe(FileKind.Other);
            expect(FileKindPolicy.infer('/Nextcloud/Injust/Rushes', true, LinkTargetType.PlanStep)).toBe(FileKind.Folder);
            expect(FileKindPolicy.infer('/Nextcloud/Injust/Rushes/take.mp4', false, LinkTargetType.PlanStep)).toBe(FileKind.Visual);
        });

        it('F3 lets a stage take a video of its session', () => {
            expect(FileKindPolicy.infer('/Music/Injust/Break Me/guitar take.mov', false, LinkTargetType.Stage)).toBe(FileKind.Visual);
            expect(FileKindPolicy.allows(FileKind.Visual, LinkTargetType.Stage)).toBe(true);
        });

        it('versions masters, mixes and demos only', () => {
            expect(FILE_KINDS.filter((kind) => FileKindPolicy.isVersioned(kind))).toEqual(['demo', 'mix', 'master']);
        });
    });
});
