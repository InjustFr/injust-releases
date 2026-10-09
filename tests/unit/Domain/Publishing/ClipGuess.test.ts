import { describe, expect, it } from 'vitest';
import { ClipGuess, clipWords, type GuessSong } from '../../../../src/main/Domain/Publishing/ClipGuess';
import { PostKind } from '../../../../src/main/Domain/Publishing/PostKind';
import type { Id } from '../../../../src/main/Domain/Shared/Id';

const song = (id: string, title: string): GuessSong => ({ id: id as Id<'Song'>, title });

const SNH = song('snh', 'She Needs Help');
const LSFU = song('lsfu', 'Life’s So Fucked Up');
const HELP = song('help', 'Help');
const NGE = song('nge', 'Never Good Enough');
const EP = [SNH, LSFU, NGE];

const kind = (path: string): string | null => ClipGuess.guess(path, []).kind;

describe('ClipGuess (J5, §5.1)', () => {
    it('splits names into words, without accents, apostrophes or camel case', () => {
        expect(clipWords('Bêtisier/snhGtrTake3_FINAL-v2')).toEqual(['betisier', 'snh', 'gtr', 'take', '3', 'final', 'v', '2']);
        expect(clipWords('Life’s So Fucked Up')).toEqual(['lifes', 'so', 'fucked', 'up']);
    });

    it.each([
        ['Track by track/snh.mov', PostKind.TracklistMontage],
        ['titre par titre.mp4', PostKind.TracklistMontage],
        ['how to play the guitar riff.mov', PostKind.HowToPlay],
        ['leçon riff.mov', PostKind.HowToPlay],
        ['acoustique salon.mov', PostKind.StrippedVersion],
        ['dépouillé.mov', PostKind.StrippedVersion],
        ['bass playthrough.mov', PostKind.BassPlaythrough],
        ['snh_gtr_take3.mov', PostKind.GuitarPlaythrough],
        ['PT 2.mov', PostKind.GuitarPlaythrough],
        ['voix lead.mov', PostKind.VocalTake],
        ['perf chorus.mov', PostKind.Performance],
        ['lyrics vertical.mov', PostKind.LyricClip],
        ['facecam histoire.mov', PostKind.SongStory],
        ['teaser 15s.mov', PostKind.TeaserSnippet],
        ['décompte J-3.mov', PostKind.Countdown],
        ['out now.mov', PostKind.OutNow],
        ['pre-save.mov', PostKind.PresavePush],
        ['broll_rain.mov', PostKind.MoodBroll],
        ['b roll 2.mov', PostKind.MoodBroll],
        ['Bêtisier.mov', PostKind.Blooper],
        ['coulisses studio.mov', PostKind.StudioBts],
        ['neural preset.mov', PostKind.ToneClip],
        ['layers.mov', PostKind.LayerBreakdown],
        ['pedalboard.mov', PostKind.GearSetup],
    ])('%s is a %s', (path, expected) => {
        expect(kind(path)).toBe(expected);
    });

    it('guesses nothing for a camera name or a Canvas loop', () => {
        expect(kind('IMG_4411.MOV')).toBeNull();
        expect(kind('canvas loop.mp4')).toBeNull();
    });

    it('finds the song by its title words in order, the longest title first', () => {
        expect(ClipGuess.guess('She Needs Help/perf.mov', [HELP, SNH]).songId).toBe('snh');
        expect(ClipGuess.guess('help me.mov', [HELP, SNH]).songId).toBe('help');
        expect(ClipGuess.guess('lifes so fucked up live.mov', EP).songId).toBe('lsfu');
    });

    it('falls back to initials of two letters or more, unless another song shares them', () => {
        expect(ClipGuess.guess('snh_gtr_take3.mov', EP)).toEqual({ songId: 'snh', kind: PostKind.GuitarPlaythrough });
        expect(ClipGuess.guess('snhGtrTake3.mov', EP).songId).toBe('snh');
        expect(ClipGuess.guess('lsfu perf.mov', EP).songId).toBe('lsfu');
        expect(ClipGuess.guess('snh perf.mov', [SNH, song('other', 'Some New Hope')]).songId).toBeNull();
    });

    it('falls back to the only song of a single, else to no song', () => {
        expect(ClipGuess.guess('IMG_4411.MOV', [LSFU]).songId).toBe('lsfu');
        expect(ClipGuess.guess('IMG_4411.MOV', EP).songId).toBeNull();
    });
});
