import { describe, expect, it } from 'vitest';
import type { GateView, PlanStepView, ReleaseRefView } from '../../../../contract/views';
import { createI18nFor, MESSAGES } from '../../i18n/index';
import type { MessageTree } from '../../i18n/messages';
import {
    automaticNote,
    clipCount,
    gateCount,
    reviewNotes,
    stepNotes,
    type NoteSource,
    type ReviewNoteFormat,
    type StepNoteFormat,
} from './gateNote';

const format: StepNoteFormat = {
    list: (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`),
    dayYear: (day) => `«${day}»`,
    day: (day) => `‹${day}›`,
    stepTitle: (entry) => entry.title ?? `[${entry.templateKey ?? ''}]`,
    shootName: (key) => `{${key}}`,
    localDay: (instant) => instant.slice(0, 10),
    kindName: (kind) => `{${kind}}`,
};

const step = (change: Partial<PlanStepView>): PlanStepView => ({
    id: '01J0000000000000000000000A',
    templateKey: null,
    title: null,
    notes: null,
    phase: 'production',
    offsetDays: -70,
    deadline: '2027-07-09',
    pinnedOn: null,
    templateOffsetDays: null,
    moved: false,
    status: 'todo',
    completedAt: null,
    overdue: false,
    dueSoon: false,
    deletable: false,
    gate: null,
    files: [],
    shoot: null,
    video: null,
    videoMissing: null,
    review: false,
    clips: null,
    ...change,
});

const song = (id: string, title: string) => ({ id, title });

const release: NoteSource = {
    trackCount: 5,
    pitchCandidates: [song('a', 'She Needs Help'), song('b', 'Never Good Enough'), song('c', 'Song 4'), song('d', 'Song 5')],
    reusedIsrcs: [],
};

const mixing = (statuses: (PlanStepView['status'] | null)[]): GateView => ({
    kind: 'stage',
    stage: 'mixing',
    satisfied: false,
    songs: statuses.map((status, index) => ({
        id: `s${String(index)}`,
        title: ['LSFU', 'She Needs Help', 'Never Good Enough', 'Song 4', 'Song 5'][index] ?? '',
        status,
    })),
});

const single = (change: Partial<ReleaseRefView>): ReleaseRefView => ({
    id: 'single',
    title: 'Life’s So Fucked Up',
    type: 'single',
    tone: 'berry',
    releaseOn: '2027-07-30',
    out: false,
    ...change,
});

describe('stepNotes', () => {
    it('names the songs a stage gate still waits for, singular or plural', () => {
        const gate = mixing(['done', 'in_progress', 'todo', 'todo', 'todo']);
        expect(stepNotes(step({ templateKey: 'mix_approved', gate }), release, format)).toEqual([
            {
                key: 'plan.gate.notMixed',
                params: { songs: 'She Needs Help, Never Good Enough, Song 4 and Song 5' },
                count: 4,
                action: null,
            },
        ]);
        const one = mixing(['done', 'skipped', null, 'done', 'todo']);
        expect(stepNotes(step({ templateKey: 'mix_approved', gate: one }), release, format)).toEqual([
            { key: 'plan.gate.notMixed', params: { songs: 'Song 5' }, count: 1, action: null },
        ]);
    });

    it('speaks of masters for the mastering gate and offers to move the date when late', () => {
        const gate: GateView = {
            kind: 'stage',
            stage: 'mastering',
            satisfied: false,
            songs: [{ id: 'x', title: 'Song 5', status: 'in_progress' }],
        };
        expect(stepNotes(step({ templateKey: 'master_delivered', gate, overdue: true }), release, format)).toEqual([
            { key: 'plan.gate.noMaster', params: { songs: 'Song 5' }, count: 1, action: { kind: 'change_release_date' } },
        ]);
    });

    it('asks for songs when the release has no tracks, and says nothing once every song is through', () => {
        const empty: GateView = { kind: 'stage', stage: 'mixing', satisfied: false, songs: [] };
        expect(stepNotes(step({ templateKey: 'mix_approved', gate: empty }), release, format)).toEqual([
            { key: 'plan.gate.noTracks', params: {}, count: null, action: null },
        ]);
        expect(stepNotes(step({ templateKey: 'mix_approved', gate: mixing(['done', 'skipped', null]) }), release, format)).toEqual([]);
    });

    it('names the single filling a slot, scheduled or out, or offers to mark one', () => {
        const scheduled: GateView = { kind: 'single', rank: 1, satisfied: false, single: single({}) };
        expect(stepNotes(step({ templateKey: 'lead_single_out', gate: scheduled }), release, format)).toEqual([
            {
                key: 'plan.gate.singleOn',
                params: { single: 'Life’s So Fucked Up', dayYear: '«2027-07-30»' },
                count: null,
                action: { kind: 'open_release', id: 'single' },
            },
        ]);
        const out: GateView = { kind: 'single', rank: 1, satisfied: true, single: single({ out: true }) };
        expect(stepNotes(step({ templateKey: 'lead_single_out', gate: out }), release, format)[0]?.key).toBe('plan.gate.singleOut');
        const none: GateView = { kind: 'single', rank: 2, satisfied: false, single: null };
        expect(stepNotes(step({ templateKey: 'second_single_out', gate: none }), release, format)).toEqual([
            { key: 'plan.gate.noSingle', params: {}, count: null, action: { kind: 'mark_single' } },
        ]);
    });

    it('lists the songs that can still be pitched', () => {
        const pitch = step({ templateKey: 'spotify_pitch' });
        expect(stepNotes(pitch, { ...release, trackCount: 4 }, format)).toEqual([
            { key: 'plan.pitch.all', params: { n: 4 }, count: null, action: null },
        ]);
        expect(stepNotes(pitch, release, format)).toEqual([
            {
                key: 'plan.pitch.some',
                params: { songs: 'She Needs Help, Never Good Enough, Song 4 and Song 5' },
                count: null,
                action: null,
            },
        ]);
        expect(stepNotes(pitch, { ...release, trackCount: 1, pitchCandidates: [song('a', 'She Needs Help')] }, format)).toEqual([
            { key: 'plan.pitch.some', params: { songs: 'She Needs Help' }, count: null, action: null },
        ]);
        expect(stepNotes(pitch, { ...release, pitchCandidates: [] }, format)).toEqual([
            { key: 'plan.pitch.none', params: {}, count: null, action: null },
        ]);
        expect(stepNotes(pitch, { ...release, trackCount: 0, pitchCandidates: [] }, format)).toEqual([]);
    });

    it('asks to reuse the ISRC of songs already out, on the metadata and upload steps', () => {
        const first = single({ out: true });
        const reused: NoteSource = {
            ...release,
            reusedIsrcs: [
                { song: song('a', 'Life’s So Fucked Up'), isrc: 'FRX202700012', firstRelease: first },
                { song: song('b', 'Sick Of Me'), isrc: null, firstRelease: first },
            ],
        };
        const expected = [
            {
                key: 'plan.isrc.reuse',
                params: { song: 'Life’s So Fucked Up', isrc: 'FRX202700012' },
                count: null,
                action: { kind: 'copy_isrc', isrc: 'FRX202700012' },
            },
            { key: 'plan.isrc.missing', params: { song: 'Sick Of Me' }, count: null, action: { kind: 'open_song', id: 'b' } },
        ];
        expect(stepNotes(step({ templateKey: 'metadata_ready' }), reused, format)).toEqual(expected);
        expect(stepNotes(step({ templateKey: 'distribution_submitted' }), reused, format)).toEqual(expected);
        expect(stepNotes(step({ templateKey: 'sacem_declared' }), reused, format)).toEqual([]);
        expect(stepNotes(step({ title: 'Vinyl test pressing' }), reused, format)).toEqual([]);
    });
});

describe('shoot notes (H2, H3)', () => {
    const single: ReleaseRefView = {
        id: 'r1',
        title: 'Life’s So Fucked Up',
        type: 'single',
        tone: 'berry',
        releaseOn: '2027-07-30',
        out: false,
    };
    const shared = (daysApart: number, done: boolean, completedAt: string | null = null) => ({
        release: single,
        templateKey: 'video_shoot',
        title: null,
        deadline: '2027-06-25',
        daysApart,
        done,
        completedAt,
    });

    it('says an open shoot of the family can share the session, the same day or within a few days', () => {
        const notes = stepNotes(
            step({ templateKey: 'photo_shoot', shoot: { sharedWith: [shared(0, false), shared(2, false)], toFilm: null } }),
            release,
            format,
        );
        expect(notes).toEqual([
            { key: 'plan.shoot.sameDay', params: { release: 'Life’s So Fucked Up', step: '{video_shoot}' }, count: null, action: null },
            { key: 'plan.shoot.shared', params: { release: 'Life’s So Fucked Up', step: '{video_shoot}', n: 2 }, count: 2, action: null },
        ]);
    });

    it('says a done shoot of the family may have covered this one, on the day it was done', () => {
        const notes = stepNotes(
            step({ templateKey: 'photo_shoot', shoot: { sharedWith: [shared(1, true, '2027-06-26T08:00:00.000Z')], toFilm: null } }),
            release,
            format,
        );
        expect(notes.map((entry) => [entry.key, entry.params['day']])).toEqual([['plan.shoot.sharedDone', '‹2027-06-26›']]);
    });

    it('names a renamed shoot by its own title', () => {
        const renamed = { ...shared(0, false), title: 'Studio day' };
        const notes = stepNotes(step({ templateKey: 'photo_shoot', shoot: { sharedWith: [renamed], toFilm: null } }), release, format);
        expect(notes[0]?.params['step']).toBe('Studio day');
    });

    it('reads as a sentence about the other shoot in English and French', () => {
        for (const [language, done, same] of [
            ['en', 'Life’s So Fucked Up’s video shoot was done on Sat 26 Jun', 'Same day as Life’s So Fucked Up’s video shoot'],
            [
                'fr',
                'La séance vidéo de Life’s So Fucked Up a eu lieu le sam. 26 juin',
                'Même jour que la séance vidéo de Life’s So Fucked Up',
            ],
        ] as const) {
            const { t } = createI18nFor(language).global;
            const notes = stepNotes(
                step({
                    templateKey: 'photo_shoot',
                    shoot: { sharedWith: [shared(0, true, '2027-06-26T08:00:00.000Z'), shared(0, false)], toFilm: null },
                }),
                release,
                {
                    ...format,
                    day: () => (language === 'en' ? 'Sat 26 Jun' : 'sam. 26 juin'),
                    shootName: (key) => t(`plan.shoot.name.${key}`),
                },
            ).map((note) => t(note.key, note.params));
            expect(notes[0]).toContain(done);
            expect(notes[0]).not.toContain('done was done');
            expect(notes[1]).toContain(same);
        }
    });

    it('lists the songs still to film on an EP or album video shoot, or says every song is filmed', () => {
        const toFilm = [song('a', 'She Needs Help'), song('b', 'Never Good Enough')];
        expect(stepNotes(step({ templateKey: 'video_shoot', shoot: { sharedWith: [], toFilm } }), release, format)).toEqual([
            { key: 'plan.shoot.toFilm', params: { songs: 'She Needs Help and Never Good Enough' }, count: null, action: null },
        ]);
        expect(stepNotes(step({ templateKey: 'video_shoot', shoot: { sharedWith: [], toFilm: [] } }), release, format)[0]?.key).toBe(
            'plan.shoot.allFilmed',
        );
    });

    it('gives way to the step’s own notes', () => {
        expect(
            stepNotes(
                step({ templateKey: 'video_shoot', notes: 'Studio B', shoot: { sharedWith: [shared(0, false)], toFilm: [] } }),
                release,
                format,
            ),
        ).toEqual([]);
    });
});

describe('posting-step notes', () => {
    const song5 = { id: 's5', title: 'Life’s So Fucked Up' };
    const ep: ReleaseRefView = { id: 'ep', title: 'Untitled EP', type: 'ep', tone: 'berry', releaseOn: '2027-09-17', out: false };

    it('names the video of a posting step and links it to Publishing', () => {
        const id = '01J0000000000000000000000A';
        expect(
            stepNotes(
                step({
                    templateKey: 'cover_reveal',
                    video: { kind: 'cover_reveal', song: song5, inReleaseWeekOf: null, clips: [], stockLeft: null, clipNote: null },
                }),
                release,
                format,
            ),
        ).toEqual([
            {
                key: 'plan.video.planned',
                params: { kind: '{cover_reveal}', song: 'Life’s So Fucked Up' },
                count: null,
                action: { kind: 'open_post', key: `s:${id}` },
            },
        ]);
    });

    it('adds the other release whose week the video falls in', () => {
        const notes = stepNotes(
            step({
                templateKey: 'snippet_posted',
                video: { kind: 'teaser_snippet', song: song5, inReleaseWeekOf: ep, clips: [], stockLeft: null, clipNote: null },
            }),
            release,
            format,
        );
        expect(notes.map((entry) => [entry.key, entry.params['release'] ?? null])).toEqual([
            ['plan.video.planned', null],
            ['plan.video.inReleaseWeek', 'Untitled EP'],
        ]);
    });

    it('says why there is no video yet, and gives way to the step’s own notes', () => {
        expect(stepNotes(step({ templateKey: 'cover_reveal', videoMissing: 'no_tracks' }), release, format)[0]?.key).toBe(
            'plan.video.noTracks',
        );
        expect(stepNotes(step({ templateKey: 'cover_reveal', videoMissing: 'no_date' }), release, format)[0]?.key).toBe(
            'plan.video.noDate',
        );
        expect(stepNotes(step({ templateKey: 'cover_reveal', notes: 'Mine', videoMissing: 'no_date' }), release, format)).toEqual([]);
    });
});

describe('clip count of shoot and editing steps (J12)', () => {
    it('counts the clips and the ready ones', () => {
        expect(clipCount(step({ clips: { count: 14, ready: 9 } }))).toEqual({
            key: 'footage.plan.clips',
            params: { n: 14, ready: 9 },
            count: 14,
            action: null,
        });
        expect(clipCount(step({}))).toBeNull();
    });
});

describe('gateCount and automaticNote', () => {
    it('counts the songs through a stage gate', () => {
        expect(gateCount(mixing(['done', 'in_progress', 'todo', 'todo', null]))).toEqual({
            key: 'plan.gate.mixed',
            params: { done: 2, total: 5 },
            count: null,
            action: null,
        });
        expect(
            gateCount({ kind: 'stage', stage: 'mastering', satisfied: false, songs: [{ id: 'x', title: 'X', status: 'skipped' }] })?.key,
        ).toBe('plan.gate.mastered');
        expect(gateCount({ kind: 'stage', stage: 'mixing', satisfied: false, songs: [] })).toBeNull();
        expect(gateCount({ kind: 'single', rank: 1, satisfied: false, single: null })).toBeNull();
        expect(gateCount(null)).toBeNull();
    });

    it('explains why a gated step cannot be ticked', () => {
        expect(automaticNote(mixing([]))?.key).toBe('plan.gate.auto.mixing');
        expect(automaticNote({ kind: 'stage', stage: 'mastering', satisfied: false, songs: [] })?.key).toBe('plan.gate.auto.mastering');
        expect(automaticNote({ kind: 'single', rank: 1, satisfied: false, single: null })?.key).toBe('plan.gate.auto.single');
        expect(automaticNote(null)).toBeNull();
    });
});

describe('promotion review note (N11)', () => {
    const reviewFormat: ReviewNoteFormat = {
        list: (names) => format.list(names),
        day: (day) => `‹${day}›`,
        coverage: (source, day) => `${source} as of ${day}`,
    };

    it('says which files the results come from, and offers the review', () => {
        const results = {
            spotify: [{ period: '28day' as const, metrics: { streams: 3412 }, asOf: '2027-10-20', sharedSongs: [] }],
            window: null,
            platforms: [{ source: 'instagram' as const, posts: 14, metrics: { views: 18420 }, asOf: '2027-10-17' }],
        };
        expect(reviewNotes(step({ review: true }), { results }, reviewFormat)).toEqual([
            {
                key: 'stats.plan.review',
                params: { coverage: 'spotify as of ‹2027-10-20› and instagram as of ‹2027-10-17›' },
                count: null,
                action: { kind: 'review_songs' },
            },
        ]);
    });

    it('asks for files when none covers the release, and stays silent on other steps', () => {
        expect(reviewNotes(step({ review: true }), { results: null }, reviewFormat)).toEqual([
            { key: 'stats.plan.reviewNone', params: {}, count: null, action: { kind: 'review_songs' } },
        ]);
        expect(reviewNotes(step({ review: false }), { results: null }, reviewFormat)).toEqual([]);
    });
});

describe('note keys', () => {
    it('exist in both languages, with the parameters the notes fill', () => {
        const keys: Record<string, string[]> = {
            'plan.gate.notMixed': ['songs'],
            'plan.gate.noMaster': ['songs'],
            'plan.gate.noTracks': [],
            'plan.gate.singleOn': ['dayYear', 'single'],
            'plan.gate.singleOut': ['dayYear', 'single'],
            'plan.gate.noSingle': [],
            'plan.gate.mixed': ['done', 'total'],
            'plan.gate.mastered': ['done', 'total'],
            'plan.gate.auto.mixing': [],
            'plan.gate.auto.mastering': [],
            'plan.gate.auto.single': [],
            'plan.pitch.all': ['n'],
            'plan.pitch.some': ['songs'],
            'plan.pitch.none': [],
            'plan.isrc.reuse': ['isrc', 'song'],
            'plan.isrc.missing': ['song'],
            'plan.shoot.sameDay': ['release', 'step'],
            'plan.shoot.shared': ['n', 'release', 'step'],
            'plan.shoot.sharedDone': ['day', 'release', 'step'],
            'plan.shoot.toFilm': ['songs'],
            'plan.shoot.allFilmed': [],
            'plan.shoot.name.photo_shoot': [],
            'plan.shoot.name.video_shoot': [],
            'plan.shoot.name.post_release_shoot': [],
            'stats.plan.review': ['coverage'],
            'stats.plan.reviewNone': [],
        };
        for (const language of ['en', 'fr']) {
            for (const [key, params] of Object.entries(keys)) {
                const message = key
                    .split('.')
                    .reduce<MessageTree | string | undefined>(
                        (tree, part) => (typeof tree === 'object' ? tree[part] : undefined),
                        MESSAGES[language],
                    );
                expect(typeof message, `${language} ${key}`).toBe('string');
                const found = [...(typeof message === 'string' ? message : '').matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '');
                expect([...new Set(found)].sort(), `${language} ${key}`).toEqual(params);
            }
        }
    });
});
