import { InvalidIpi } from './Exception/InvalidIpi';

const FORMAT = /^\d{9,11}$/u;

export class Ipi {
    private constructor(private readonly digits: string) {}

    static of(raw: string): Ipi {
        const digits = raw.replace(/[\s.]/gu, '');
        if (!FORMAT.test(digits)) {
            throw new InvalidIpi(raw.trim());
        }
        return new Ipi(digits);
    }

    toString(): string {
        return this.digits;
    }
}
