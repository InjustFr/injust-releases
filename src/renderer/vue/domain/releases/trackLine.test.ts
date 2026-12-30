import { describe, expect, it } from 'vitest';
import type { TrackView, WarningView } from '../../../../contract/views';
import { fileLink, releaseRef, songSummary } from '../../testing/fixtures';
import { trackLine } from './trackLine';

const TODAY = '2027-07-01';

const track = (over: Partial<TrackView> = {}): TrackView => ({
    position: 1,
    song: songSummary(),
    single: null,
    finalMaster: null,
    ...over,
});

const finished = songSummary({ title: 'Life’s So Fucked Up', state: 'finished', progress: 100, currentStage: null, hasFinalMaster: true });

describe('trackLine', () => {
    it('names the final master of a finished song, and the single that carries it', () => {
        const line = trackLine(
            track({
                song: finished,
                finalMaster: fileLink({ final: true, version: 2 }),
                single: releaseRef({ id: 'single', type: 'single', releaseOn: '2027-07-30' }),
            }),
            [],
            TODAY,
        );
        expect(line).toEqual({ final: { version: 2 }, stage: null, needed: null, single: { day: '2027-07-30' }, flag: null });
    });

    it('gives the current stage and the needed-by day otherwise', () => {
        const song = songSummary({
            neededBy: { stage: 'mixing', day: '2027-07-09', release: releaseRef(), overdue: false },
        });
        expect(trackLine(track({ song }), [], TODAY)).toMatchObject({
            final: null,
            stage: { key: 'mixing', title: null },
            needed: { day: '2027-07-09', late: null },
            flag: null,
        });
    });

    it('counts the days late when the needed-by day has passed', () => {
        const song = songSummary({ neededBy: { stage: 'mixing', day: '2027-06-28', release: releaseRef(), overdue: true } });
        expect(trackLine(track({ song }), [], TODAY).needed).toEqual({ day: '2027-06-28', late: 3 });
    });

    it('flags a mastered song without a final master (W8), by id since titles are not unique', () => {
        const song = songSummary({ id: 'intro-1', title: 'Intro', state: 'finished', progress: 100, currentStage: null });
        const twin = songSummary({ id: 'intro-2', title: 'Intro', state: 'finished', progress: 100, currentStage: null });
        const warning: WarningView = { code: 'final_master_missing', severity: 'warning', params: { song: 'Intro', songId: 'intro-1' } };
        expect(trackLine(track({ song }), [warning], TODAY)).toMatchObject({ final: null, stage: null, flag: 'noFinal' });
        expect(trackLine(track({ song: twin }), [warning], TODAY).flag).toBeNull();
    });

    it('flags a final master that is missing on disk (W8)', () => {
        const line = trackLine(track({ song: finished, finalMaster: fileLink({ final: true, missing: true }) }), [], TODAY);
        expect([line.final, line.flag]).toEqual([null, 'finalMissing']);
    });
});
