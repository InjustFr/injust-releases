export const LYRICS_MAX = 10000;

const LINE_BREAKS = /\r\n?/gu;
const TRAILING_SPACES = /[^\S\n]+$/gmu;

export class Lyrics {
    private constructor(private readonly text: string) {}

    static of(raw: string | null): Lyrics | null {
        if (raw === null) {
            return null;
        }
        const text = raw
            .normalize('NFC')
            .replace(LINE_BREAKS, '\n')
            .replace(TRAILING_SPACES, '')
            .replace(/^\n+|\n+$/gu, '');
        if (text.trim() === '') {
            return null;
        }
        return new Lyrics(Array.from(text).slice(0, LYRICS_MAX).join('').trimEnd());
    }

    lines(): string[] {
        return this.text.split('\n');
    }

    equals(other: Lyrics): boolean {
        return this.text === other.text;
    }

    toString(): string {
        return this.text;
    }
}
