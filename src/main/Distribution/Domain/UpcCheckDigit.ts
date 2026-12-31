const DIGITS = /^\d{12,13}$/u;

export const UpcCheckDigit = {
    isValid(code: string): boolean {
        if (!DIGITS.test(code)) {
            return false;
        }
        const digits = Array.from(code, Number);
        const check = digits.pop() ?? 0;
        const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
        return (10 - (sum % 10)) % 10 === check;
    },
};
