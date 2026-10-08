export type Slot = 'A' | 'B';

export interface LevelMatch {
    louder: Slot | null;
    db: number;
    gains: Record<Slot, number>;
}

const SILENCE = 1e-9;
const SAME_DB = 0.05;

export function rms(channels: readonly Float32Array[]): number {
    let sum = 0;
    let count = 0;
    for (const channel of channels) {
        for (const sample of channel) {
            sum += sample * sample;
        }
        count += channel.length;
    }
    return count === 0 ? 0 : Math.sqrt(sum / count);
}

export const toDecibels = (ratio: number): number => 20 * Math.log10(ratio);
export const fromDecibels = (db: number): number => 10 ** (db / 20);

export function levelMatch(a: number, b: number): LevelMatch {
    if (a <= SILENCE || b <= SILENCE) {
        return { louder: null, db: 0, gains: { A: 1, B: 1 } };
    }
    const db = toDecibels(b / a);
    const rounded = Math.round(Math.abs(db) * 10) / 10;
    if (rounded < SAME_DB) {
        return { louder: null, db: 0, gains: { A: 1, B: 1 } };
    }
    return db > 0
        ? { louder: 'B', db: rounded, gains: { A: 1, B: fromDecibels(-Math.abs(db)) } }
        : { louder: 'A', db: rounded, gains: { A: fromDecibels(-Math.abs(db)), B: 1 } };
}

export function clock(seconds: number): string {
    const whole = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
    const hours = Math.floor(whole / 3600);
    const minutes = Math.floor((whole % 3600) / 60);
    const rest = String(whole % 60).padStart(2, '0');
    return hours > 0 ? `${String(hours)}:${String(minutes).padStart(2, '0')}:${rest}` : `${String(minutes)}:${rest}`;
}
