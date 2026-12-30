import { describe, expect, it } from 'vitest';
import type { FootageShootView } from '../../../../contract/views';
import { releaseRef } from '../../testing/fixtures';
import { isMainShoot, shootRows } from './shoots';

const shoot = (templateKey: string, clips = 0, status: FootageShootView['step']['status'] = 'todo'): FootageShootView => ({
    release: releaseRef(),
    step: { id: templateKey, templateKey, title: null, status, doneOn: null },
    folder: null,
    clips,
    ready: 0,
});

describe('shoots on the Footage tab', () => {
    it('shows the video and post-release shoots, and any step that holds clips', () => {
        expect(isMainShoot(shoot('video_shoot'))).toBe(true);
        expect(isMainShoot(shoot('post_release_shoot', 0, 'done'))).toBe(true);
        expect(isMainShoot(shoot('video_shoot', 0, 'skipped'))).toBe(false);
        expect(isMainShoot(shoot('photo_shoot'))).toBe(false);
        expect(isMainShoot(shoot('teasers_ready', 3))).toBe(true);
    });

    it('folds the others behind a count', () => {
        const all = [shoot('photo_shoot'), shoot('video_shoot'), shoot('teasers_ready')];
        expect(shootRows(all, false)).toEqual({ shown: [all[1]], hidden: 2 });
        expect(shootRows(all, true)).toEqual({ shown: all, hidden: 0 });
    });
});
