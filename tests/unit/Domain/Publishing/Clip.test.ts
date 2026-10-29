import { describe, expect, it } from 'vitest';
import { Release } from '../../../../src/main/Domain/Catalog/Release';
import { ReleaseTone } from '../../../../src/main/Domain/Catalog/ReleaseTone';
import { FileKind } from '../../../../src/main/Domain/Library/FileKind';
import { FileLink } from '../../../../src/main/Domain/Library/FileLink';
import { LinkLocation } from '../../../../src/main/Domain/Library/LinkLocation';
import { LinkTargetType, type LinkTarget } from '../../../../src/main/Domain/Library/LinkTarget';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { legacyTemplate } from '../../../support/ReleaseFixtures';
import { StepKey } from '../../../../src/main/Domain/Planning/Template/StepKey';
import { Clip } from '../../../../src/main/Domain/Publishing/Clip';
import { ClipSource, ClipSources, type ClipFacts, type ClipStep } from '../../../../src/main/Domain/Publishing/ClipSources';
import { ClipState, ClipStates, type PickedPost } from '../../../../src/main/Domain/Publishing/ClipState';
import { ClipAlreadyUsed } from '../../../../src/main/Domain/Publishing/Exception/ClipAlreadyUsed';
import { ClipDayOutOfRange } from '../../../../src/main/Domain/Publishing/Exception/ClipDayOutOfRange';
import { ClipPicked } from '../../../../src/main/Domain/Publishing/Exception/ClipPicked';
import { PostKey } from '../../../../src/main/Domain/Publishing/PostKey';
import { PostKind } from '../../../../src/main/Domain/Publishing/PostKind';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { newId, type Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';

const NOW = Instant.of('2027-08-16T10:00:00Z');
const TODAY = Day.of('2027-08-16');
const SONG = newId<'Song'>();
const KEY = PostKey.rhythm(Day.of('2027-08-20'));

const clipFacts = (over: Partial<ClipFacts> = {}): ClipFacts => ({
    linkId: newId<'FileLink'>(),
    songId: SONG,
    kind: PostKind.GuitarPlaythrough,
    source: ClipSource.VideoShoot,
    releaseId: null,
    stepId: null,
    shootId: null,
    readyOn: Day.of('2027-08-13'),
    postKey: KEY,
    usedOn: null,
    ...over,
});

const post = (status: WorkStatus): PickedPost => ({
    key: KEY,
    day: Day.of('2027-08-20'),
    status,
    kind: PostKind.GuitarPlaythrough,
    songId: SONG,
});

describe('Clip (J3, J6, J7)', () => {
    it('is blank and empty until tagged, picked or marked', () => {
        const clip = Clip.blank(newId<'FileLink'>(), NOW);
        expect(clip.isEmpty()).toBe(true);
        clip.tag(SONG, PostKind.Performance, NOW);
        expect([clip.songId(), clip.kind(), clip.isEmpty()]).toEqual([SONG, PostKind.Performance, false]);
        clip.tag(null, null, NOW);
        expect(clip.isEmpty()).toBe(true);
    });

    it('J6 refuses a pick once used, and moves to the latest post otherwise', () => {
        const clip = Clip.blank(newId<'FileLink'>(), NOW);
        clip.pickFor(KEY, NOW);
        const other = PostKey.rhythm(Day.of('2027-08-22'));
        clip.pickFor(other, NOW);
        expect(clip.postKey()?.toString()).toBe(other.toString());
        clip.unpick(NOW);
        clip.markUsed(TODAY, null, TODAY, NOW);
        expect(() => {
            clip.pickFor(KEY, NOW);
        }).toThrow(ClipAlreadyUsed);
    });

    it('J7 refuses a mark by hand while picked, and days outside the last ten years', () => {
        const clip = Clip.blank(newId<'FileLink'>(), NOW);
        expect(() => {
            clip.markUsed(TODAY, Day.of('2027-08-20'), TODAY, NOW);
        }).toThrow(ClipPicked);
        expect(() => {
            clip.markUsed(TODAY.plus(1), null, TODAY, NOW);
        }).toThrow(ClipDayOutOfRange);
        expect(() => {
            clip.markUsed(TODAY.plus(-3651), null, TODAY, NOW);
        }).toThrow(ClipDayOutOfRange);
        clip.markUsed(TODAY.plus(-3650), null, TODAY, NOW);
        expect(clip.usedOn()?.toString()).toBe('2017-08-18');
        clip.markUsed(null, null, TODAY, NOW);
        expect(clip.isEmpty()).toBe(true);
    });

    it('J8 clears a pick whose post is gone when marked used by hand', () => {
        const clip = Clip.restore({ ...Clip.blank(newId<'FileLink'>(), NOW).toState(), postKey: KEY });
        clip.markUsed(TODAY, null, TODAY, NOW);
        expect([clip.postKey(), clip.usedOn()?.toString()]).toEqual([null, '2027-08-16']);
    });
});

describe('ClipState (J8)', () => {
    it('reads used by hand first, then the pick’s post, then not sorted, then ready', () => {
        expect(ClipStates.of(clipFacts({ usedOn: Day.of('2027-08-15') }), post(WorkStatus.Todo))).toMatchObject({
            state: ClipState.Used,
            usedByHand: true,
        });
        expect(ClipStates.of(clipFacts(), post(WorkStatus.Done))).toMatchObject({ state: ClipState.Used, usedByHand: false });
        expect(ClipStates.of(clipFacts(), post(WorkStatus.Done)).usedOn?.toString()).toBe('2027-08-20');
        expect(ClipStates.of(clipFacts(), post(WorkStatus.Skipped))).toMatchObject({ state: ClipState.Picked, skipped: true });
        expect(ClipStates.of(clipFacts(), post(WorkStatus.InProgress))).toMatchObject({ state: ClipState.Picked, skipped: false });
        expect(ClipStates.of(clipFacts(), null).state).toBe(ClipState.Ready);
        expect(ClipStates.of(clipFacts({ kind: null }), null).state).toBe(ClipState.Unsorted);
    });
});

describe('ClipSources (J1, J2)', () => {
    const created = Instant.of('2027-08-16T09:00:00Z');
    const release = Release.create(newId<'Release'>(), 'Untitled EP', 'ep', Day.of('2027-09-17'), ReleaseTone.Berry, created);
    const generated = Plan.generate(release.id(), legacyTemplate('ep'), created);
    const plan = Plan.restore({
        ...generated.toState(),
        steps: generated
            .toState()
            .steps.map((step) =>
                step.key === StepKey.VideoShoot
                    ? { ...step, status: WorkStatus.Done, completedAt: Instant.of('2027-08-13T18:00:00Z') }
                    : step,
            ),
    });
    const stepOf = (key: StepKey): ClipStep => {
        const step = plan.step(key);
        if (step === null) {
            throw new Error(key);
        }
        return { release, step };
    };
    const link = (name: string, target: LinkTarget, kind: FileKind = FileKind.Visual): FileLink =>
        FileLink.create(newId<'FileLink'>(), LinkLocation.absolute(`/Nextcloud/Injust/Shoot/${name}`), false, kind, target, null, created);

    it.each([
        [StepKey.VideoShoot, ClipSource.VideoShoot],
        [StepKey.ShotListReady, ClipSource.VideoShoot],
        [StepKey.TeasersReady, ClipSource.VideoShoot],
        [StepKey.PostReleaseShoot, ClipSource.PostReleaseShoot],
        [StepKey.SecondBatchEdited, ClipSource.PostReleaseShoot],
        [StepKey.PhotoShoot, ClipSource.Photo],
        [StepKey.CoverReveal, ClipSource.Other],
        [null, ClipSource.Other],
    ])('J2 a clip on %s comes from %s', (key, source) => {
        expect(ClipSources.ofStep(key)).toBe(source);
    });

    it('J1 lists the videos on steps, songs and stages, ready from the earlier of their link day and their shoot', () => {
        const shoot = stepOf(StepKey.VideoShoot);
        const stageId = newId<'Stage'>();
        const songId: Id<'Song'> = newId<'Song'>();
        const onShoot = link('snh_gtr_take3.MOV', { type: LinkTargetType.PlanStep, id: shoot.step.id() });
        const onSong = link('studio.mp4', { type: LinkTargetType.Song, id: songId });
        const onStage = link('bass take.m4v', { type: LinkTargetType.Stage, id: stageId });
        const photo = link('press.jpg', { type: LinkTargetType.PlanStep, id: shoot.step.id() });
        const onRelease = link('teaser.mp4', { type: LinkTargetType.Release, id: release.id() });
        const clip = Clip.blank(onShoot.id(), created);
        clip.tag(songId, PostKind.GuitarPlaythrough, created);
        const facts = ClipSources.facts({
            links: [onShoot, onSong, onStage, photo, onRelease],
            clips: new Map([[onShoot.id(), clip]]),
            steps: new Map([[shoot.step.id(), shoot]]),
            stages: new Set([stageId]),
            shoots: new Map(),
            zone: 'Europe/Paris',
        });
        expect(facts.map((fact) => [fact.linkId, fact.source, fact.readyOn.toString(), fact.kind])).toEqual(
            [
                [onShoot.id(), ClipSource.VideoShoot, '2027-08-13', PostKind.GuitarPlaythrough],
                [onSong.id(), ClipSource.Studio, '2027-08-16', null],
                [onStage.id(), ClipSource.Studio, '2027-08-16', null],
            ].sort((a, b) => ((a[0] ?? '') < (b[0] ?? '') ? -1 : 1)),
        );
        expect(facts.find((fact) => fact.linkId === onShoot.id())?.releaseId).toBe(release.id());
    });

    it('J1 lists the rushes on a shoot as video shoot clips, ready from the day it was shot, and skips a shoot that is gone', () => {
        const shootId = newId<'Shoot'>();
        const rush = link('P1000123.MP4', { type: LinkTargetType.Shoot, id: shootId });
        const orphan = link('P1000124.MP4', { type: LinkTargetType.Shoot, id: newId<'Shoot'>() });
        const facts = ClipSources.facts({
            links: [rush, orphan],
            clips: new Map(),
            steps: new Map(),
            stages: new Set(),
            shoots: new Map([[shootId, Day.of('2027-08-10')]]),
            zone: 'Europe/Paris',
        });
        expect(facts.map((fact) => [fact.linkId, fact.source, fact.readyOn.toString(), fact.shootId, fact.stepId])).toEqual([
            [rush.id(), ClipSource.VideoShoot, '2027-08-10', shootId, null],
        ]);
    });
});
