import { InvalidCoad } from './Exception/InvalidCoad';

const FORMAT = /^\d{1,12}$/u;

export class Coad {
    private constructor(private readonly digits: string) {}

    static of(raw: string): Coad {
        const digits = raw.replace(/[\s.]/gu, '');
        if (!FORMAT.test(digits)) {
            throw new InvalidCoad(raw.trim());
        }
        return new Coad(digits);
    }

    toString(): string {
        return this.digits;
    }
}
