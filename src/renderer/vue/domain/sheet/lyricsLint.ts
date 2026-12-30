import type { SheetCheckView } from '../../../../contract/views';

const SECTION =
    /^\s*[[(]?\s*(?:intro|verse|pre-?chorus|chorus|bridge|hook|outro|couplet|pr[ée]-?refrain|refrain|pont)\s*\d*\s*[\])]?\s*:?\s*$/iu;
const REPEAT = /(?:\(\s*[x×]\s*\d+\s*\)|(?:^|\s)[x×]\s*\d+\b|\b\d+\s*[x×](?=\s|$|\)))/iu;
const SPEAKER = /^\s*\p{L}[\p{L}'’-]*\s*:/u;
const LOWERCASE = /^\s*\p{Ll}/u;

const note = (key: string, params: Record<string, string | number> = {}): SheetCheckView => ({ key, level: 'note', params });

export function lyricsChecks(text: string | null): SheetCheckView[] {
    if (text === null) {
        return [];
    }
    const lines = text.split('\n').filter((line) => line.trim() !== '');
    const checks: SheetCheckView[] = [];
    const section = lines.find((line) => SECTION.test(line));
    if (section !== undefined) {
        checks.push(note('lyrics.sections', { line: section.trim() }));
    }
    for (const line of lines) {
        const repeat = REPEAT.exec(line);
        if (repeat !== null) {
            checks.push(note('lyrics.repeats', { mark: repeat[0].trim() }));
            break;
        }
    }
    const lowercase = lines.filter((line) => LOWERCASE.test(line)).length;
    if (lowercase > 0) {
        checks.push(note('lyrics.lowercase', { n: lowercase }));
    }
    if (lines.some((line) => !SECTION.test(line) && SPEAKER.test(line))) {
        checks.push(note('lyrics.speaker'));
    }
    return checks;
}
