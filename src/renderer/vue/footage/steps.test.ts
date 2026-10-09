import { describe, expect, it } from 'vitest';
import { takesClips } from './steps';

describe('steps that hold clips (J2)', () => {
    it('are the shoot and editing steps', () => {
        expect(takesClips('video_shoot')).toBe(true);
        expect(takesClips('second_batch_edited')).toBe(true);
        expect(takesClips('distrokid_upload')).toBe(false);
        expect(takesClips(null)).toBe(false);
    });
});
