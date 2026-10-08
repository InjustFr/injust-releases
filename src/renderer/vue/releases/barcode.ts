const L_CODES = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'] as const;
const G_CODES = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'] as const;
const R_CODES = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'] as const;
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'] as const;

const START = '101';
const CENTER = '01010';
const END = '101';
export const BARCODE_MODULES = 95;

export interface Bar {
    x: number;
    width: number;
    guard: boolean;
}

export interface Barcode {
    format: 'ean13' | 'upca';
    bars: Bar[];
    groups: string[];
}

const DIGITS = /^\d+$/;

function digitAt(digits: string, index: number): number {
    return Number(digits.charAt(index));
}

function pattern(ean: string): { modules: string; guards: boolean[] } {
    const parity = PARITY[digitAt(ean, 0)] ?? PARITY[0];
    let modules = START;
    const guards = [true, true, true];
    for (let index = 1; index <= 6; index += 1) {
        const codes = parity.charAt(index - 1) === 'G' ? G_CODES : L_CODES;
        const code = codes[digitAt(ean, index)] ?? '';
        modules += code;
        guards.push(...Array.from(code, () => false));
    }
    modules += CENTER;
    guards.push(...Array.from(CENTER, () => true));
    for (let index = 7; index <= 12; index += 1) {
        const code = R_CODES[digitAt(ean, index)] ?? '';
        modules += code;
        guards.push(...Array.from(code, () => false));
    }
    modules += END;
    guards.push(true, true, true);
    return { modules, guards };
}

function runs(modules: string, guards: readonly boolean[]): Bar[] {
    const bars: Bar[] = [];
    let index = 0;
    while (index < modules.length) {
        if (modules.charAt(index) !== '1') {
            index += 1;
            continue;
        }
        const start = index;
        while (index < modules.length && modules.charAt(index) === '1' && guards[index] === guards[start]) {
            index += 1;
        }
        bars.push({ x: start, width: index - start, guard: guards[start] ?? false });
    }
    return bars;
}

export function barcode(code: string): Barcode | null {
    const digits = code.replace(/\s/g, '');
    if (!DIGITS.test(digits) || (digits.length !== 12 && digits.length !== 13)) {
        return null;
    }
    const upca = digits.length === 12;
    const ean = upca ? `0${digits}` : digits;
    const { modules, guards } = pattern(ean);
    const groups = upca
        ? [digits.slice(0, 1), digits.slice(1, 6), digits.slice(6, 11), digits.slice(11)]
        : [digits.slice(0, 1), digits.slice(1, 7), digits.slice(7)];
    return { format: upca ? 'upca' : 'ean13', bars: runs(modules, guards), groups };
}
