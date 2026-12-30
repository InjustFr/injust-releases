export const GENRE_SUGGESTIONS: readonly string[] = [
    'Alternative',
    'Rock',
    'Indie Rock',
    'Hard Rock',
    'Metal',
    'Punk',
    'Pop',
    'Singer/Songwriter',
    'Electronic',
    'French Pop',
];

export function genreOptions(current: readonly (string | null)[]): { value: string; label: string }[] {
    const extra = current.filter(
        (genre): genre is string => genre !== null && !GENRE_SUGGESTIONS.some((known) => known.toLowerCase() === genre.toLowerCase()),
    );
    return [...GENRE_SUGGESTIONS, ...extra].map((genre) => ({ value: genre, label: genre }));
}
