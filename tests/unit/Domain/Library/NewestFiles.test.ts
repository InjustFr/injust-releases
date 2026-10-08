import { describe, expect, it } from 'vitest';
import { NewestFiles } from '../../../../src/main/Domain/Library/NewestFiles';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';

const file = (name: string, at: string) => ({ path: `/Bounces/${name}`, name, modifiedAt: Instant.of(at) });

describe('NewestFiles (I4)', () => {
    it('picks the newest Logic project', () => {
        const projects = [file('Old.logicx', '2026-03-01T10:00:00Z'), file('New.logicx', '2026-03-05T10:00:00Z')];
        expect(NewestFiles.project(projects)?.name).toBe('New.logicx');
        expect(NewestFiles.project([])).toBeNull();
    });

    it('picks the newest bounce, preferring lossless within 120 seconds', () => {
        expect(NewestFiles.bounce([file('Mix 2.wav', '2026-03-01T10:00:00Z'), file('Mix 3.wav', '2026-03-02T10:00:00Z')])?.name).toBe(
            'Mix 3.wav',
        );
        expect(NewestFiles.bounce([file('Mix 3.wav', '2026-03-02T10:00:00Z'), file('Mix 3.mp3', '2026-03-02T10:01:59Z')])?.name).toBe(
            'Mix 3.wav',
        );
        expect(NewestFiles.bounce([file('Mix 3.aif', '2026-03-02T10:00:00Z'), file('Mix 3.mp3', '2026-03-02T10:02:00Z')])?.name).toBe(
            'Mix 3.mp3',
        );
        expect(NewestFiles.bounce([file('Idea.m4a', '2026-03-02T10:00:00Z')])?.name).toBe('Idea.m4a');
        expect(NewestFiles.bounce([])).toBeNull();
    });

    it('knows the lossless formats', () => {
        expect(['a.wav', 'a.AIFF', 'a.aif', 'a.aifc', 'a.caf', 'a.flac'].every((name) => NewestFiles.isLossless(name))).toBe(true);
        expect(['a.mp3', 'a.m4a', 'a.aac', 'a.ogg', 'a.opus'].some((name) => NewestFiles.isLossless(name))).toBe(false);
    });
});
