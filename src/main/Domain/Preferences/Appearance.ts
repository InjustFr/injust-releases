export const Appearance = {
    System: 'system',
    Light: 'light',
    Dark: 'dark',
} as const;
export type Appearance = (typeof Appearance)[keyof typeof Appearance];

export const APPEARANCES: readonly Appearance[] = Object.values(Appearance);

export function isAppearance(raw: string): raw is Appearance {
    return (APPEARANCES as readonly string[]).includes(raw);
}
