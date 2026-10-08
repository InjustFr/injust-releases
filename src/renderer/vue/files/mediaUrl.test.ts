import { describe, expect, it } from 'vitest';
import { mediaUrl } from './mediaUrl';

const ID = '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F';

describe('mediaUrl', () => {
    it('builds the media URL of a playable or previewable link from its id', () => {
        expect(mediaUrl({ id: ID, missing: false, playable: true, previewable: false })).toBe(`injust-media://link/${ID}`);
        expect(mediaUrl({ id: ID, missing: false, playable: false, previewable: true })).toBe(`injust-media://link/${ID}`);
    });

    it('has no URL for a missing file or a file that cannot be played or previewed', () => {
        expect(mediaUrl({ id: ID, missing: true, playable: true, previewable: false })).toBeNull();
        expect(mediaUrl({ id: ID, missing: false, playable: false, previewable: false })).toBeNull();
    });
});
