import { describe, expect, it } from 'vitest';
import { fileLink, songDetail, stageView } from '../../testing/fixtures';
import { newestMix, songFiles } from './files';

const mixing = stageView({
    id: 'mixing',
    files: [
        fileLink({ id: 'mix3', kind: 'mix', version: 3, name: 'SNH Mix 3.wav', target: { type: 'stage', id: 'mixing' } }),
        fileLink({ id: 'mix1', kind: 'mix', version: 1, name: 'SNH mix 1.aif', playable: false, target: { type: 'stage', id: 'mixing' } }),
    ],
});
const song = songDetail({
    masters: [fileLink({ id: 'master2', version: 2 })],
    files: [
        fileLink({ id: 'folder', kind: 'folder', fileType: 'folder', name: 'She needs help', version: null, playable: false }),
        fileLink({ id: 'memo', kind: 'voice_memo', name: 'Enregistrement.m4a', version: null }),
        fileLink({ id: 'project', kind: 'logic_project', fileType: 'logic_project', name: 'SNH.logicx', version: null }),
        fileLink({ id: 'mix4', kind: 'mix', version: 4, name: 'SNH Mix 4.wav', missing: true }),
    ],
    stages: [stageView({ id: 'ideation', key: 'ideation' }), mixing],
});

describe('song files', () => {
    it('groups the song and stage links by kind, in the page order', () => {
        const grouped = songFiles(song);
        expect(grouped.groups.map((group) => group.key)).toEqual(['master', 'mix', 'voice_memo', 'logic_project', 'songFolder']);
        expect(grouped.groups[1]?.files.map((entry) => [entry.file.id, entry.stage?.id ?? null])).toEqual([
            ['mix4', null],
            ['mix3', 'mixing'],
            ['mix1', 'mixing'],
        ]);
        expect(grouped.count).toBe(7);
        expect(grouped.all.map((file) => file.id)).toContain('mix1');
    });

    it('shows only one stage’s files when filtered', () => {
        const grouped = songFiles(song, 'mixing');
        expect(grouped.groups.map((group) => group.key)).toEqual(['mix']);
        expect(grouped.count).toBe(2);
    });

    it('picks the newest playable mix that is on disk to compare with', () => {
        expect(newestMix(song)?.id).toBe('mix3');
        expect(newestMix(songDetail())).toBeNull();
        const twins = songDetail({
            files: [
                fileLink({ id: 'old', kind: 'mix', version: 2, addedAt: '2027-06-01T10:00:00.000Z' }),
                fileLink({ id: 'new', kind: 'mix', version: 2, addedAt: '2027-06-20T10:00:00.000Z' }),
            ],
        });
        expect(newestMix(twins)?.id).toBe('new');
    });
});
