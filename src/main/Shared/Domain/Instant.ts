export class Instant {
    private constructor(private readonly ms: number) {}

    static of(iso: string): Instant {
        const ms = Date.parse(iso);
        if (Number.isNaN(ms)) {
            throw new RangeError(`Not an instant: ${iso}`);
        }
        return new Instant(ms);
    }

    static ofEpochMs(ms: number): Instant {
        if (!Number.isFinite(ms)) {
            throw new RangeError(`Not an instant: ${String(ms)}`);
        }
        return new Instant(Math.trunc(ms));
    }

    epochMs(): number {
        return this.ms;
    }

    plusMs(ms: number): Instant {
        return new Instant(this.ms + ms);
    }

    isBefore(other: Instant): boolean {
        return this.ms < other.ms;
    }

    equals(other: Instant): boolean {
        return this.ms === other.ms;
    }

    toString(): string {
        return new Date(this.ms).toISOString();
    }
}
