import { InvalidIswc } from './Exception/InvalidIswc';

const FORMAT = /^T\d{10}$/u;
const SEPARATORS = /[\s.-]/gu;

export class Iswc {
    private constructor(private readonly code: string) {}

    static of(raw: string): Iswc {
        const code = raw.replace(SEPARATORS, '').toUpperCase();
        if (!FORMAT.test(code) || Iswc.checkDigit(code) !== Number(code.slice(10))) {
            throw new InvalidIswc(raw.trim());
        }
        return new Iswc(code);
    }

    private static checkDigit(code: string): number {
        const digits = Array.from(code.slice(1, 10), Number);
        const sum = digits.reduce((total, digit, index) => total + (index + 1) * digit, 1);
        return (10 - (sum % 10)) % 10;
    }

    equals(other: Iswc): boolean {
        return this.code === other.code;
    }

    display(): string {
        const digits = this.code.slice(1);
        return `T-${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
    }

    toString(): string {
        return this.code;
    }
}
