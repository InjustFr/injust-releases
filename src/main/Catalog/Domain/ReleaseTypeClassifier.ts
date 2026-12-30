import { ReleaseType } from './ReleaseType';

export const SINGLE_MAX_TRACKS = 3;
export const EP_MAX_TRACKS = 6;
export const LONG_TRACK_SECONDS = 600;
export const LONG_RELEASE_SECONDS = 1800;

export interface TypeFit {
    readonly types: ReleaseType[];
    readonly durationsKnown: boolean;
}

function byCount(count: number): ReleaseType[] {
    if (count === 0) {
        return [];
    }
    if (count <= SINGLE_MAX_TRACKS) {
        return [ReleaseType.Single];
    }
    return count <= EP_MAX_TRACKS ? [ReleaseType.Ep] : [ReleaseType.Album];
}

function byDurations(durations: readonly number[]): ReleaseType[] {
    const total = durations.reduce((sum, seconds) => sum + seconds, 0);
    if (durations.length > EP_MAX_TRACKS || total >= LONG_RELEASE_SECONDS) {
        return [ReleaseType.Album];
    }
    if (durations.length > SINGLE_MAX_TRACKS || durations.some((seconds) => seconds >= LONG_TRACK_SECONDS)) {
        return [ReleaseType.Ep];
    }
    return [ReleaseType.Single];
}

export const ReleaseTypeClassifier = {
    acceptable(durations: readonly (number | null)[]): TypeFit {
        const known = durations.filter((seconds): seconds is number => seconds !== null);
        if (durations.length === 0 || known.length !== durations.length) {
            return { types: byCount(durations.length), durationsKnown: false };
        }
        return { types: byDurations(known), durationsKnown: true };
    },

    totalSeconds(durations: readonly (number | null)[]): number {
        return durations.reduce<number>((sum, seconds) => sum + (seconds ?? 0), 0);
    },
};
