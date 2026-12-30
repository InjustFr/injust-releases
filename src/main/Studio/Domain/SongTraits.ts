import { OptionalText } from '../../Shared/Domain/OptionalText';
import { InvalidBpm } from './Exception/InvalidBpm';
import { InvalidDuration } from './Exception/InvalidDuration';
import type { MusicalKey } from './MusicalKey';

export const BPM_MIN = 20;
export const BPM_MAX = 400;
export const TUNING_MAX = 40;
export const DURATION_MIN = 1;
export const DURATION_MAX = 5999;

export interface SongTraitsInput {
    bpm: number | null;
    key: MusicalKey | null;
    tuning: string | null;
    durationSeconds: number | null;
}

export class SongTraits {
    private constructor(
        readonly bpm: number | null,
        readonly key: MusicalKey | null,
        readonly tuning: string | null,
        readonly durationSeconds: number | null,
    ) {}

    static of(input: SongTraitsInput): SongTraits {
        return new SongTraits(
            input.bpm === null ? null : SongTraits.tempo(input.bpm),
            input.key,
            OptionalText.of(input.tuning, TUNING_MAX),
            input.durationSeconds === null ? null : SongTraits.duration(input.durationSeconds),
        );
    }

    static none(): SongTraits {
        return new SongTraits(null, null, null, null);
    }

    private static tempo(bpm: number): number {
        const rounded = Math.round(bpm * 100) / 100;
        if (!Number.isFinite(rounded) || rounded < BPM_MIN || rounded > BPM_MAX) {
            throw new InvalidBpm(bpm);
        }
        return rounded;
    }

    private static duration(seconds: number): number {
        if (!Number.isInteger(seconds) || seconds < DURATION_MIN || seconds > DURATION_MAX) {
            throw new InvalidDuration();
        }
        return seconds;
    }
}
