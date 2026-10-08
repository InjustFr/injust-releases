import { InvalidIsrc } from './Exception/InvalidIsrc';

const FORMAT = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/;

export class Isrc {
    private constructor(private readonly code: string) {}

    static of(raw: string): Isrc {
        const code = raw.replace(/[-\s]/gu, '').toUpperCase();
        if (!FORMAT.test(code)) {
            throw new InvalidIsrc(raw.trim());
        }
        return new Isrc(code);
    }

    equals(other: Isrc): boolean {
        return this.code === other.code;
    }

    toString(): string {
        return this.code;
    }
}
