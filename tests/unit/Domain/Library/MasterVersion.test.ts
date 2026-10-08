import { describe, expect, it } from 'vitest';
import { InvalidVersion } from '../../../../src/main/Domain/Library/Exception/InvalidVersion';
import { MasterVersion } from '../../../../src/main/Domain/Library/MasterVersion';

describe('MasterVersion (S8)', () => {
    it.each([
        ['Darkest Memories - Mastering03.wav', 3],
        ['Break me_Master02.wav', 2],
        ['Darkest Memories - Mix 7', 7],
        ['Break Me - Mix v12.mp3', 12],
        ['Song Demo 2.m4a', 2],
        ['Song Mockup 3.wav', 3],
        ['Song mock-up 4.wav', 4],
        ['Song MASTER-01.wav', 1],
        ['Song master 999.wav', 999],
    ])('reads %s as version %i', (name, version) => {
        expect(MasterVersion.parse(name)).toBe(version);
    });

    it.each(['Break Me.wav', 'Master.wav', 'Song Master00.wav', 'Song Master 1000.wav', 'Mixolydian 2.wav'])(
        'finds no version in %s',
        (name) => {
            expect(MasterVersion.parse(name)).toBeNull();
        },
    );

    it('accepts edited versions from 1 to 999 only', () => {
        expect(MasterVersion.of(null)).toBeNull();
        expect(MasterVersion.of(1)).toBe(1);
        expect(MasterVersion.of(999)).toBe(999);
        expect(() => MasterVersion.of(0)).toThrow(InvalidVersion);
        expect(() => MasterVersion.of(1000)).toThrow(InvalidVersion);
        expect(() => MasterVersion.of(2.5)).toThrow(InvalidVersion);
    });
});
