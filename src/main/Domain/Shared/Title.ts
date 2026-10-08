export const Title = {
    normalize(raw: string, max: number): string {
        const collapsed = raw.normalize('NFC').trim().replace(/\s+/gu, ' ');
        return Array.from(collapsed).slice(0, max).join('').trim();
    },
};
