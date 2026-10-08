export interface SizeLabel {
    key: 'files.size.bytes' | 'files.size.kilo' | 'files.size.mega' | 'files.size.giga';
    value: number;
    digits: number;
}

const UNIT = 1000;

export function fileSize(bytes: number): SizeLabel {
    if (bytes < UNIT) {
        return { key: 'files.size.bytes', value: bytes, digits: 0 };
    }
    if (bytes < UNIT ** 2) {
        return { key: 'files.size.kilo', value: bytes / UNIT, digits: 0 };
    }
    if (bytes < UNIT ** 3) {
        return { key: 'files.size.mega', value: bytes / UNIT ** 2, digits: 1 };
    }
    return { key: 'files.size.giga', value: bytes / UNIT ** 3, digits: 1 };
}
