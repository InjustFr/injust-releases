export const SHARE_BP_MIN = 1;
export const SHARE_BP_TOTAL = 10000;

export const ShareBp = {
    isValid(bp: number): boolean {
        return Number.isInteger(bp) && bp >= SHARE_BP_MIN && bp <= SHARE_BP_TOTAL;
    },

    decimal(bp: number): string {
        return `${String(Math.floor(bp / 100))}.${String(bp % 100).padStart(2, '0')}`;
    },
};
