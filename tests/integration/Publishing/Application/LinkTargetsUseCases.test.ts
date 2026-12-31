import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LibraryFixture } from '../../../support/LibraryFixture';
import { TestKernel } from '../../../support/TestKernel';

const UNKNOWN_ID = '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F';

describe('Linking files to a target that does not exist', () => {
    let app: TestKernel;
    let library: LibraryFixture;

    beforeEach(() => {
        app = TestKernel.boot();
        library = LibraryFixture.build(app.dir.join('home'));
    });

    afterEach(() => {
        app.close();
    });

    it.each(['song', 'stage', 'release', 'step', 'shoot'])('answers not found for an unknown %s', async (name) => {
        const type = name === 'step' ? 'plan_step' : name;
        const paths = [join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 2.wav')];

        const answer = await app.invoke('link-files', { target: { type, id: UNKNOWN_ID }, paths, kind: null });

        expect(answer).toEqual({
            ok: false,
            error: { type: `shared.not_found.${name}`, params: { id: UNKNOWN_ID }, violations: [] },
        });
        expect(app.kernel.database.get('SELECT COUNT(*) AS total FROM file_links')).toEqual({ total: 0 });
    });
});
