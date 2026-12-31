import { describe, expect, it } from 'vitest';
import { DurationsMissingCheck } from '../../../../src/main/Planning/Domain/Check/DurationsMissingCheck';
import { FinalMasterMissingCheck } from '../../../../src/main/Planning/Domain/Check/FinalMasterMissingCheck';
import { IsrcToReuseCheck } from '../../../../src/main/Planning/Domain/Check/IsrcToReuseCheck';
import { NoTracksCheck } from '../../../../src/main/Planning/Domain/Check/NoTracksCheck';
import { NotFridayCheck } from '../../../../src/main/Planning/Domain/Check/NotFridayCheck';
import { OpenStagesAfterReleaseCheck } from '../../../../src/main/Planning/Domain/Check/OpenStagesAfterReleaseCheck';
import { PitchWindowClosedCheck } from '../../../../src/main/Planning/Domain/Check/PitchWindowClosedCheck';
import type { ReleaseCheck } from '../../../../src/main/Planning/Domain/Check/ReleaseCheck';
import type { ReleaseCheckContext } from '../../../../src/main/Planning/Domain/Check/ReleaseCheckContext';
import { ReleaseChecks } from '../../../../src/main/Planning/Domain/Check/ReleaseChecks';
import { ReleasesTooCloseCheck } from '../../../../src/main/Planning/Domain/Check/ReleasesTooCloseCheck';
import { WARNING_CODES } from '../../../../src/main/Planning/Domain/Check/ReleaseWarning';
import { SingleAfterSlotCheck } from '../../../../src/main/Planning/Domain/Check/SingleAfterSlotCheck';
import { SingleTooCloseCheck } from '../../../../src/main/Planning/Domain/Check/SingleTooCloseCheck';
import { TypeMismatchCheck } from '../../../../src/main/Planning/Domain/Check/TypeMismatchCheck';
import { UploadTooLateCheck } from '../../../../src/main/Planning/Domain/Check/UploadTooLateCheck';
import type { Release } from '../../../../src/main/Catalog/Domain/Release';
import { Plan } from '../../../../src/main/Planning/Domain/Plan';
import { newId, type Id } from '../../../../src/main/Shared/Domain/Id';
import type { WorkStatus } from '../../../../src/main/Shared/Domain/WorkStatus';
import { Isrc } from '../../../../src/main/Studio/Domain/Isrc';
import type { Song } from '../../../../src/main/Studio/Domain/Song';
import { SongTraits } from '../../../../src/main/Studio/Domain/SongTraits';
import { NOW, newSong, setStage } from '../../../support/SongFixtures';
import { TODAY, newRelease, planOf, singleOf, withStep } from '../../../support/ReleaseFixtures';

const context = (release: Release, overrides: Partial<ReleaseCheckContext> = {}): ReleaseCheckContext => ({
    release,
    songs: [],
    parent: null,
    singles: [],
    plan: Plan.empty(release.id()),
    others: [],
    today: TODAY,
    missingLinks: new Set(),
    ...overrides,
});

const codes = (check: ReleaseCheck, input: ReleaseCheckContext): string[] => check.warnings(input).map((warning) => warning.code);

const timed = (title: string, seconds: number | null): Song => {
    const song = newSong(title);
    song.characterize(SongTraits.of({ bpm: null, key: null, tuning: null, durationSeconds: seconds }), NOW);
    return song;
};

const withTracks = (release: Release, songs: readonly Song[]): Release => {
    for (const song of songs) {
        release.addTrack(song, NOW);
    }
    return release;
};

describe('ReleaseChecks', () => {
    it('runs one check per warning rule, in the order of the docs', () => {
        const checks = ReleaseChecks.standard().checks.map((check) => check.constructor.name);
        expect(checks).toEqual([
            'NotFridayCheck',
            'TypeMismatchCheck',
            'DurationsMissingCheck',
            'NoTracksCheck',
            'SingleTooCloseCheck',
            'ReleasesTooCloseCheck',
            'SingleAfterSlotCheck',
            'FinalMasterMissingCheck',
            'OpenStagesAfterReleaseCheck',
            'IsrcToReuseCheck',
            'PitchWindowClosedCheck',
            'UploadTooLateCheck',
        ]);
        expect(WARNING_CODES).toHaveLength(13);
    });

    it('W1 warns when the release day is not a Friday', () => {
        const check = new NotFridayCheck();
        expect(check.warnings(context(newRelease('A', 'single', '2027-09-16')))).toEqual([
            { code: 'not_friday', severity: 'warning', params: { weekday: 4, day: '2027-09-16' } },
        ]);
        expect(codes(check, context(newRelease('A', 'single', '2027-09-17')))).toEqual([]);
        expect(codes(check, context(newRelease('A', 'single')))).toEqual([]);
    });

    it('W2 warns when the tracklist does not fit the type', () => {
        const check = new TypeMismatchCheck();
        const twoShort = [timed('A', 180), timed('B', 200)];
        const ep = withTracks(newRelease('Untitled EP', 'ep'), twoShort);
        expect(check.warnings(context(ep, { songs: twoShort }))).toEqual([
            { code: 'type_mismatch', severity: 'warning', params: { expected: 'single', count: 2, minutes: 6 } },
        ]);
        const single = withTracks(newRelease('She Needs Help', 'single'), twoShort);
        expect(codes(check, context(single, { songs: twoShort }))).toEqual([]);
        const five = Array.from({ length: 5 }, (_, index) => timed(`S${String(index)}`, null));
        expect(check.warnings(context(newRelease('Big Single', 'single'), { songs: five }))[0]?.params).toEqual({
            expected: 'ep',
            count: 5,
            minutes: 0,
        });
        expect(codes(check, context(newRelease('Empty', 'album')))).toEqual([]);
    });

    it('W3 informs about tracks without a duration', () => {
        const check = new DurationsMissingCheck();
        const songs = [timed('A', null), timed('B', 200), timed('C', null)];
        expect(check.warnings(context(newRelease('EP', 'ep'), { songs }))).toEqual([
            { code: 'durations_missing', severity: 'info', params: { count: 2 } },
        ]);
        expect(codes(check, context(newRelease('EP', 'ep'), { songs: [timed('A', 200)] }))).toEqual([]);
    });

    it('W4 warns when the release has no tracks', () => {
        const check = new NoTracksCheck();
        expect(codes(check, context(newRelease('EP', 'ep')))).toEqual(['no_tracks']);
        expect(codes(check, context(withTracks(newRelease('EP', 'ep'), [newSong()])))).toEqual([]);
    });

    it('W5 warns when the lead single comes out less than 42 days before its parent', () => {
        const check = new SingleTooCloseCheck();
        const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
        const at42 = singleOf(ep, 'Life’s So Fucked Up', '2027-08-06');
        const at41 = singleOf(ep, 'Life’s So Fucked Up', '2027-08-07');
        const later = singleOf(ep, 'She Needs Help', '2027-09-10');
        const undated = singleOf(ep, 'Break Me', null);
        expect(codes(check, context(ep, { singles: [later, at42, undated] }))).toEqual([]);
        expect(check.warnings(context(ep, { singles: [undated, at41] }))).toEqual([
            { code: 'single_too_close', severity: 'warning', params: { single: 'Life’s So Fucked Up', singleId: at41.id(), days: 41 } },
        ]);
        expect(codes(check, context(newRelease('Untitled EP', 'ep'), { singles: [at41] }))).toEqual([]);
    });

    it('W6 warns on the later of two upcoming releases less than 28 days apart', () => {
        const check = new ReleasesTooCloseCheck();
        const first = newRelease('Break Me', 'single', '2027-03-05');
        const at28 = newRelease('She Needs Help', 'single', '2027-04-02');
        const at27 = newRelease('She Needs Help', 'single', '2027-04-01');
        expect(codes(check, context(at28, { others: [first] }))).toEqual([]);
        expect(check.warnings(context(at27, { others: [first] }))).toEqual([
            { code: 'releases_too_close', severity: 'warning', params: { first: 'Break Me', second: 'She Needs Help', days: 27 } },
        ]);
        expect(codes(check, context(first, { others: [at27] }))).toEqual([]);
    });

    it('W6 counts a parent and its single, and ignores releases that are out or unscheduled', () => {
        const check = new ReleasesTooCloseCheck();
        const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
        const single = singleOf(ep, 'She Needs Help', '2027-09-03');
        expect(codes(check, context(ep, { others: [single] }))).toEqual(['releases_too_close']);
        const out = newRelease('Sick Of Me', 'single', '2026-10-01');
        const soon = newRelease('Light In My Darkness', 'single', '2026-10-09');
        expect(codes(check, context(soon, { others: [out, newRelease('Someday', 'album')] }))).toEqual([]);
        expect(codes(check, context(out, { others: [newRelease('Before', 'single', '2026-09-30')] }))).toEqual([]);
        const sameDay = newRelease('Twin', 'single', '2026-10-09');
        expect(codes(check, context(soon, { others: [sameDay] }))).toEqual(['releases_too_close']);
    });

    it('W7 warns when the single filling a slot comes after the slot’s deadline', () => {
        const check = new SingleAfterSlotCheck();
        const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
        const onTime = singleOf(ep, 'Life’s So Fucked Up', '2027-07-30');
        const late = singleOf(ep, 'Life’s So Fucked Up', '2027-08-06');
        expect(codes(check, context(ep, { plan: planOf(ep), singles: [onTime] }))).toEqual([]);
        expect(check.warnings(context(ep, { plan: planOf(ep), singles: [late] }))).toEqual([
            {
                code: 'single_after_slot',
                severity: 'warning',
                params: { single: 'Life’s So Fucked Up', singleId: late.id(), deadline: '2027-07-30' },
            },
        ]);
        expect(codes(check, context(newRelease('Untitled EP', 'ep'), { plan: planOf(ep), singles: [late] }))).toEqual([]);
        const album = newRelease('Darkest Memories', 'album', '2027-09-17');
        const second = singleOf(album, 'She Needs Help', '2027-08-20');
        const lead = singleOf(album, 'Break Me', '2027-07-16');
        expect(check.warnings(context(album, { plan: planOf(album), singles: [second, lead] })).map((warning) => warning.params)).toEqual([
            { single: 'She Needs Help', singleId: second.id(), deadline: '2027-08-13' },
        ]);
    });

    it('W8 warns about a mastered song without a final master, or a final master missing on disk', () => {
        const check = new FinalMasterMissingCheck();
        const mastered = newSong('Mastered');
        setStage(mastered, 'mastering', 'done');
        const inProgress = newSong('In Progress');
        setStage(inProgress, 'mastering', 'in_progress');
        const withMaster = (title: string): { song: Song; link: Id<'FileLink'> } => {
            const song = newSong(title);
            const link = newId<'FileLink'>();
            song.chooseFinalMaster({ id: () => link, kind: () => 'master', target: () => ({ type: 'song', id: song.id() }) }, NOW);
            setStage(song, 'mastering', 'done');
            return { song, link };
        };
        const present = withMaster('Present');
        const missing = withMaster('Missing');
        expect(
            check.warnings(
                context(newRelease('EP', 'ep'), {
                    songs: [mastered, inProgress, present.song, missing.song],
                    missingLinks: new Set([missing.link]),
                }),
            ),
        ).toEqual([
            { code: 'final_master_missing', severity: 'warning', params: { song: 'Mastered', songId: mastered.id() } },
            { code: 'final_master_not_found', severity: 'warning', params: { song: 'Missing', songId: missing.song.id() } },
        ]);
    });

    it('W9 informs about open stages once the release is out', () => {
        const check = new OpenStagesAfterReleaseCheck();
        const finished = newSong('Finished');
        finished.completeAllStages(NOW);
        const songs = [finished, newSong('Open A'), newSong('Open B')];
        expect(check.warnings(context(newRelease('Out', 'ep', '2026-10-08'), { songs }))).toEqual([
            { code: 'open_stages_after_release', severity: 'info', params: { count: 2 } },
        ]);
        expect(codes(check, context(newRelease('Upcoming', 'ep', '2026-10-09'), { songs }))).toEqual([]);
        expect(codes(check, context(newRelease('Out', 'ep', '2026-10-01'), { songs: [finished] }))).toEqual([]);
    });

    it('W10 warns when an EP or album includes a song out as a single without a recorded ISRC', () => {
        const check = new IsrcToReuseCheck();
        const song = newSong('Life’s So Fucked Up');
        const ep = withTracks(newRelease('Untitled EP', 'ep', '2027-09-17'), [song]);
        const outSingle = withTracks(newRelease('Life’s So Fucked Up (single)', 'single', '2026-09-25'), [song]);
        const upcomingSingle = withTracks(newRelease('Upcoming', 'single', '2026-10-30'), [song]);
        expect(check.warnings(context(ep, { songs: [song], others: [upcomingSingle, outSingle] }))).toEqual([
            {
                code: 'isrc_to_reuse',
                severity: 'warning',
                params: {
                    song: 'Life’s So Fucked Up',
                    songId: song.id(),
                    single: 'Life’s So Fucked Up (single)',
                    singleId: outSingle.id(),
                },
            },
        ]);
        expect(codes(check, context(ep, { songs: [song], others: [upcomingSingle] }))).toEqual([]);
        expect(codes(check, context(outSingle, { songs: [song], others: [ep] }))).toEqual([]);
        song.assignIsrc(Isrc.of('FRX202612345'), NOW);
        expect(codes(check, context(ep, { songs: [song], others: [outSingle] }))).toEqual([]);
    });

    const deadlineCase = (check: ReleaseCheck, key: 'spotify_pitch' | 'distribution_submitted', releaseOn: string, status: WorkStatus) => {
        const release = newRelease('Untitled EP', 'ep', releaseOn);
        return codes(check, context(release, { plan: withStep(planOf(release), key, { status }) }));
    };

    it('W11 warns when the pitch step is open less than 7 days before release', () => {
        const check = new PitchWindowClosedCheck();
        expect(deadlineCase(check, 'spotify_pitch', '2026-10-14', 'todo')).toEqual(['pitch_window_closed']);
        expect(deadlineCase(check, 'spotify_pitch', '2026-10-14', 'in_progress')).toEqual(['pitch_window_closed']);
        expect(deadlineCase(check, 'spotify_pitch', '2026-10-15', 'todo')).toEqual([]);
        expect(deadlineCase(check, 'spotify_pitch', '2026-10-14', 'done')).toEqual([]);
        expect(deadlineCase(check, 'spotify_pitch', '2026-10-14', 'skipped')).toEqual([]);
        expect(deadlineCase(check, 'spotify_pitch', '2026-10-08', 'todo')).toEqual([]);
        expect(codes(check, context(newRelease('Back catalogue', 'ep', '2026-10-10')))).toEqual([]);
    });

    it('W12 warns when the upload step is open less than 21 days before release', () => {
        const check = new UploadTooLateCheck();
        expect(deadlineCase(check, 'distribution_submitted', '2026-10-28', 'todo')).toEqual(['upload_too_late']);
        expect(deadlineCase(check, 'distribution_submitted', '2026-10-29', 'todo')).toEqual([]);
        expect(deadlineCase(check, 'distribution_submitted', '2026-10-28', 'done')).toEqual([]);
        expect(deadlineCase(check, 'distribution_submitted', '2026-10-07', 'todo')).toEqual([]);
    });
});
