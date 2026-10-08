import { UnknownMusicalKey } from './Exception/UnknownMusicalKey';

export const TONICS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
export type Tonic = (typeof TONICS)[number];

export const MODES = ['major', 'minor'] as const;
export type Mode = (typeof MODES)[number];

const isTonic = (raw: string): raw is Tonic => (TONICS as readonly string[]).includes(raw);
const isMode = (raw: string): raw is Mode => (MODES as readonly string[]).includes(raw);

export class MusicalKey {
    private constructor(
        readonly tonic: Tonic,
        readonly mode: Mode,
    ) {}

    static of(raw: string): MusicalKey {
        const [tonic = '', mode = '', ...rest] = raw.trim().split(':');
        if (rest.length > 0 || !isTonic(tonic) || !isMode(mode)) {
            throw new UnknownMusicalKey(raw.trim());
        }
        return new MusicalKey(tonic, mode);
    }

    static all(): MusicalKey[] {
        return MODES.flatMap((mode) => TONICS.map((tonic) => new MusicalKey(tonic, mode)));
    }

    equals(other: MusicalKey): boolean {
        return this.tonic === other.tonic && this.mode === other.mode;
    }

    toString(): string {
        return `${this.tonic}:${this.mode}`;
    }
}
