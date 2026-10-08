import { describe, expect, it } from 'vitest';
import { fileSize } from './size';

describe('fileSize', () => {
    it('picks a decimal unit with one digit from megabytes up', () => {
        expect(fileSize(512)).toEqual({ key: 'files.size.bytes', value: 512, digits: 0 });
        expect(fileSize(2_048)).toEqual({ key: 'files.size.kilo', value: 2.048, digits: 0 });
        expect(fileSize(38_200_000)).toEqual({ key: 'files.size.mega', value: 38.2, digits: 1 });
        expect(fileSize(2_100_000_000)).toEqual({ key: 'files.size.giga', value: 2.1, digits: 1 });
    });
});
