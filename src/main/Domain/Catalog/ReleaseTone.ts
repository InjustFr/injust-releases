export const ReleaseTone = {
    Berry: 'berry',
    Honey: 'honey',
    Moss: 'moss',
    Fjord: 'fjord',
    Heather: 'heather',
    Blossom: 'blossom',
    Lichen: 'lichen',
    Rust: 'rust',
} as const;
export type ReleaseTone = (typeof ReleaseTone)[keyof typeof ReleaseTone];

export const RELEASE_TONES: readonly ReleaseTone[] = Object.values(ReleaseTone);

export function isReleaseTone(raw: string): raw is ReleaseTone {
    return (RELEASE_TONES as readonly string[]).includes(raw);
}

export const ReleaseTones = {
    next(existingCount: number): ReleaseTone {
        const index = ((Math.trunc(existingCount) % RELEASE_TONES.length) + RELEASE_TONES.length) % RELEASE_TONES.length;
        return RELEASE_TONES[index] ?? ReleaseTone.Berry;
    },
};
