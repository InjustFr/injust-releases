import { InvalidUpc } from './Exception/InvalidUpc';

const FORMAT = /^\d{12,13}$/;

export class Upc {
    private constructor(private readonly code: string) {}

    static of(raw: string): Upc {
        const code = raw.replace(/\s/gu, '');
        if (!FORMAT.test(code)) {
            throw new InvalidUpc(raw.trim());
        }
        return new Upc(code);
    }

    equals(other: Upc): boolean {
        return this.code === other.code;
    }

    toString(): string {
        return this.code;
    }
}
