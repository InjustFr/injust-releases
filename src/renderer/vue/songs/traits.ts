export const TONICS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
export const MODES = ['major', 'minor'] as const;

export type Tonic = (typeof TONICS)[number];
export type Mode = (typeof MODES)[number];

export interface KeyParts {
    tonic: string;
    mode: Mode;
}

export const KEY_CODES: readonly string[] = MODES.flatMap((mode) => TONICS.map((tonic) => `${tonic}:${mode}`));

const TONIC_KEYS: Record<Tonic, string> = {
    C: 'C',
    'C#': 'Cs',
    D: 'D',
    Eb: 'Eb',
    E: 'E',
    F: 'F',
    'F#': 'Fs',
    G: 'G',
    Ab: 'Ab',
    A: 'A',
    Bb: 'Bb',
    B: 'B',
};

const isTonic = (value: string): value is Tonic => (TONICS as readonly string[]).includes(value);
const isMode = (value: string): value is Mode => (MODES as readonly string[]).includes(value);

export function keyParts(code: string): KeyParts | null {
    const [tonic = '', mode = ''] = code.split(':');
    if (!isTonic(tonic) || !isMode(mode)) {
        return null;
    }
    return { tonic: TONIC_KEYS[tonic], mode };
}

export const TUNINGS = ['eStandard', 'halfStepDown', 'dropD', 'dStandard', 'dropCSharp', 'dropC', 'bStandard'] as const;

export const BPM_MIN = 20;
export const BPM_MAX = 400;
export const TUNING_MAX = 40;
export const DURATION_MAX = 5999;
export const ISRC_LENGTH = 12;

const DURATION = /^(\d{1,2}):([0-5]\d)$/;
const SECONDS_ONLY = /^\d{1,4}$/;

export function parseDuration(text: string): number | null | 'invalid' {
    const value = text.trim();
    if (value === '') {
        return null;
    }
    const match = DURATION.exec(value);
    if (match !== null) {
        return Number(match[1]) * 60 + Number(match[2]);
    }
    if (SECONDS_ONLY.test(value)) {
        return Number(value);
    }
    return 'invalid';
}

export function maskDuration(text: string): string {
    const digits = text.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) {
        return digits;
    }
    return `${digits.slice(0, digits.length - 2)}:${digits.slice(-2)}`;
}

export function normaliseIsrc(text: string): string | null {
    const value = text.replace(/[\s-]/g, '').toUpperCase();
    return value === '' ? null : value;
}

export function parseBpm(text: string | number | null | undefined): number | null {
    if (text === null || text === undefined || text === '') {
        return null;
    }
    const value = typeof text === 'number' ? text : Number(text.replace(',', '.'));
    return Number.isFinite(value) ? value : null;
}
