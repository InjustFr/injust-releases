export const OptionalText = {
    of(raw: string | null, max: number): string | null {
        if (raw === null) {
            return null;
        }
        const trimmed = raw.normalize('NFC').trim();
        if (trimmed === '') {
            return null;
        }
        return Array.from(trimmed).slice(0, max).join('').trimEnd();
    },
};
