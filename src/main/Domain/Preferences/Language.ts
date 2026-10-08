export const Language = {
    En: 'en',
    Fr: 'fr',
} as const;
export type Language = (typeof Language)[keyof typeof Language];

export const LANGUAGES: readonly Language[] = Object.values(Language);

export function isLanguage(raw: string): raw is Language {
    return (LANGUAGES as readonly string[]).includes(raw);
}
