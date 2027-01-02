import { describe, expect, it } from 'vitest';
import type { FileLinkView, SongDetailView } from '../../../../contract/views';
import { reviewOrder, reviewSound } from './review';

const idea = (id: string, take: 'like' | null, day: string) => ({ id, state: 'idea' as const, take, createdAt: `2026-10-${day}` });

const file = (id: string, facts: Partial<FileLinkView> = {}): FileLinkView =>
    ({
        id,
        kind: 'mix',
        missing: false,
        playable: true,
        openable: true,
        modifiedAt: '2026-10-01',
        addedAt: '2026-10-01',
        ...facts,
    }) as FileLinkView;

const song = (files: FileLinkView[], stageFiles: FileLinkView[] = []) =>
    ({ masters: [], files, stages: [{ files: stageFiles }] }) as unknown as SongDetailView;

describe('reviewOrder', () => {
    it('puts the ideas without a take first, newest created first in each group, and leaves the other songs out', () => {
        const songs = [
            idea('old', null, '01'),
            idea('judged-new', 'like', '09'),
            idea('new', null, '05'),
            idea('judged-old', 'like', '02'),
            { ...idea('started', null, '08'), state: 'in_progress' as const },
            { ...idea('shelved', null, '08'), state: 'shelved' as const },
        ];
        expect(reviewOrder(songs)).toEqual(['new', 'old', 'judged-new', 'judged-old']);
    });
});

describe('reviewSound', () => {
    it('plays the newest bounce it can, by file date then link date, stages included', () => {
        const found = reviewSound(
            song(
                [
                    file('aiff', { playable: false, modifiedAt: '2026-10-09' }),
                    file('older', { modifiedAt: '2026-10-02', addedAt: '2026-10-08' }),
                    file('memo', { kind: 'voice_memo', modifiedAt: '2026-10-09' }),
                    file('gone', { missing: true, modifiedAt: '2026-10-09' }),
                ],
                [file('on-stage', { kind: 'demo', modifiedAt: '2026-10-02', addedAt: '2026-10-09' })],
            ),
        );
        expect(found).toMatchObject({ kind: 'play', file: { id: 'on-stage' } });
    });

    it('says why nothing plays, and what can be opened instead', () => {
        const project = file('logic', { kind: 'logic_project', playable: false });
        expect(reviewSound(song([project]))).toEqual({ kind: 'none', unplayable: null, project });
        expect(reviewSound(song([file('gone', { missing: true })]))).toEqual({ kind: 'missing', unplayable: null, project: null });
        const aiff = file('aiff', { playable: false });
        expect(reviewSound(song([aiff, { ...project, missing: true }]))).toEqual({ kind: 'unplayable', unplayable: aiff, project: null });
    });
});
