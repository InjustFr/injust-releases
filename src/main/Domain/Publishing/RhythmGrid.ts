import type { Day } from '../Shared/Day';

export interface Rhythm {
    everyOn(day: Day): number;
    onGrid(day: Day): boolean;
}

export interface Absorber {
    readonly day: Day;
    readonly position: number;
    readonly id: string;
}

const byAbsorber = (a: Absorber, b: Absorber): number =>
    b.day.daysUntil(a.day) || a.position - b.position || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export const RhythmGrid = {
    days(from: Day, until: Day, rhythm: Rhythm, quiet: ReadonlySet<number>): Day[] {
        const days: Day[] = [];
        for (let day = from; !day.isAfter(until); day = day.plus(1)) {
            if (rhythm.onGrid(day) && !quiet.has(day.epochDays())) {
                days.push(day);
            }
        }
        return days;
    },

    absorbed(grid: readonly Day[], absorbers: readonly Absorber[], rhythm: Rhythm, isClosed: (day: Day) => boolean): Set<number> {
        const taken = new Set<number>();
        for (const absorber of [...absorbers].sort(byAbsorber)) {
            const from = absorber.day.epochDays();
            const first = grid.findIndex((day) => day.epochDays() >= from);
            if (first === -1 || (grid[first]?.epochDays() ?? Infinity) >= from + rhythm.everyOn(absorber.day)) {
                continue;
            }
            const free = grid.slice(first).find((day) => !isClosed(day));
            if (free !== undefined && !taken.has(free.epochDays())) {
                taken.add(free.epochDays());
            }
        }
        return taken;
    },
};
