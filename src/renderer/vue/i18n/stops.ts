export function tidyStops(text: string): string {
    return text.replace(/(\p{L})\.\.(?!\.)/gu, '$1.');
}
