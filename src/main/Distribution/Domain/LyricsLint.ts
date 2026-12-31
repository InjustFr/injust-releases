import type { Lyrics } from '../../Studio/Domain/Lyrics';
import { SheetFields, type SheetCheck } from './SheetField';

const SECTION =
    /^\s*[[(]?\s*(?:intro|verse|pre-?chorus|chorus|bridge|hook|outro|couplet|pr[ée]-?refrain|refrain|pont)\s*\d*\s*[\])]?\s*:?\s*$/iu;
const REPEAT = /(?:\(\s*[x×]\s*\d+\s*\)|(?:^|\s)[x×]\s*\d+\b|\b\d+\s*[x×](?=\s|$|\)))/iu;
const SPEAKER = /^\s*\p{L}[\p{L}'’-]*\s*:/u;
const LOWERCASE = /^\s*\p{Ll}/u;

export const LyricsLint = {
    checks(lyrics: Lyrics): SheetCheck[] {
        const lines = lyrics.lines().filter((line) => line.trim() !== '');
        const checks: SheetCheck[] = [];
        const section = lines.find((line) => SECTION.test(line));
        if (section !== undefined) {
            checks.push(SheetFields.check('lyrics.sections', { line: section.trim() }));
        }
        for (const line of lines) {
            const repeat = REPEAT.exec(line);
            if (repeat !== null) {
                checks.push(SheetFields.check('lyrics.repeats', { mark: repeat[0].trim() }));
                break;
            }
        }
        const lowercase = lines.filter((line) => LOWERCASE.test(line)).length;
        if (lowercase > 0) {
            checks.push(SheetFields.check('lyrics.lowercase', { n: lowercase }));
        }
        if (lines.some((line) => !SECTION.test(line) && SPEAKER.test(line))) {
            checks.push(SheetFields.check('lyrics.speaker'));
        }
        return checks;
    },
};
