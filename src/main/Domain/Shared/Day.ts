import { InvalidDay } from './Exception/InvalidDay';
import type { Instant } from './Instant';

const MS_PER_DAY = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const FRIDAY = 5;

export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const zoneFormats = new Map<string, Intl.DateTimeFormat>();

function zoneFormat(zone: string): Intl.DateTimeFormat {
    let format = zoneFormats.get(zone);
    if (format === undefined) {
        format = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
        zoneFormats.set(zone, format);
    }
    return format;
}

export class Day {
    private constructor(private readonly epochDay: number) {}

    static of(iso: string): Day {
        const match = ISO_DAY.exec(iso);
        if (match === null) {
            throw new InvalidDay(iso);
        }
        const [, year, month, day] = match.map(Number) as [number, number, number, number];
        const epochMs = Date.UTC(year, month - 1, day);
        const parsed = new Day(Math.round(epochMs / MS_PER_DAY));
        if (parsed.toString() !== iso) {
            throw new InvalidDay(iso);
        }
        return parsed;
    }

    static at(instant: Instant, zone: string): Day {
        const parts = zoneFormat(zone).formatToParts(new Date(instant.epochMs()));
        const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((candidate) => candidate.type === type)?.value ?? '';
        return Day.of(`${part('year')}-${part('month')}-${part('day')}`);
    }

    plus(days: number): Day {
        if (!Number.isInteger(days)) {
            throw new RangeError(`Days must be an integer: ${String(days)}`);
        }
        return new Day(this.epochDay + days);
    }

    epochDays(): number {
        return this.epochDay;
    }

    daysUntil(other: Day): number {
        return other.epochDay - this.epochDay;
    }

    isBefore(other: Day): boolean {
        return this.epochDay < other.epochDay;
    }

    isAfter(other: Day): boolean {
        return this.epochDay > other.epochDay;
    }

    equals(other: Day): boolean {
        return this.epochDay === other.epochDay;
    }

    isoWeekday(): IsoWeekday {
        return (((((this.epochDay + 3) % 7) + 7) % 7) + 1) as IsoWeekday;
    }

    isFriday(): boolean {
        return this.isoWeekday() === FRIDAY;
    }

    fridayOnOrBefore(): Day {
        return this.plus(-((this.isoWeekday() - FRIDAY + 7) % 7));
    }

    fridayOnOrAfter(): Day {
        return this.plus((FRIDAY - this.isoWeekday() + 7) % 7);
    }

    toString(): string {
        return new Date(this.epochDay * MS_PER_DAY).toISOString().slice(0, 10);
    }
}
