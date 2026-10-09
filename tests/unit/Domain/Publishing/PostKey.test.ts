import { describe, expect, it } from 'vitest';
import { PostKey } from '../../../../src/main/Domain/Publishing/PostKey';
import { PostOrigin } from '../../../../src/main/Domain/Publishing/PostOrigin';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { POST_KEY_PATTERN, SLOT_KEY_PATTERN } from '../../../../src/main/Presentation/Ipc/Payload';

const RELEASE = '01J9ZQ3W4X5Y6Z7A8B9C0D0001' as Id<'Release'>;
const STEP = '01J9ZQ3W4X5Y6Z7A8B9C0D0002' as Id<'PlanStep'>;
const POST = '01J9ZQ3W4X5Y6Z7A8B9C0D0003' as Id<'Post'>;

describe('PostKey (V9)', () => {
    it('formats each kind of key and parses it back', () => {
        const keys = [
            [PostKey.rhythm(Day.of('2027-07-03')), 'r:2027-07-03', PostOrigin.Rhythm],
            [PostKey.week(RELEASE, -1, 0), `w:${RELEASE}:-1:0`, PostOrigin.Week],
            [PostKey.week(RELEASE, 0, 2), `w:${RELEASE}:0:2`, PostOrigin.Week],
            [PostKey.step(STEP), `s:${STEP}`, PostOrigin.Step],
            [PostKey.added(POST), POST, PostOrigin.Added],
        ] as const;
        for (const [key, raw, origin] of keys) {
            expect(key.toString()).toBe(raw);
            expect(key.origin).toBe(origin);
            expect(PostKey.parse(raw).equals(key)).toBe(true);
            expect(PostKey.parse(raw).origin).toBe(origin);
        }
        expect(PostKey.week(RELEASE, 1, 0).releaseId()).toBe(RELEASE);
        expect(PostKey.step(STEP).stepId()).toBe(STEP);
        expect([PostKey.rhythm(Day.of('2027-07-03')).isSlot(), PostKey.week(RELEASE, 0, 0).isSlot()]).toEqual([true, true]);
        expect([PostKey.step(STEP).isSlot(), PostKey.added(POST).isSlot()]).toEqual([false, false]);
    });

    it.each(['r:2027-7-3', `w:${RELEASE}:2:0`, `w:${RELEASE}:0:3`, 's:nope', 'hello', ''])('refuses %s', (raw) => {
        expect(() => PostKey.parse(raw)).toThrow();
    });

    it('refuses a release-week number out of 0..2', () => {
        expect(() => PostKey.week(RELEASE, 0, 3)).toThrow(RangeError);
    });

    it('the channel patterns accept exactly slot and added keys, never a posting step', () => {
        const accepted = ['r:2027-07-03', `w:${RELEASE}:-1:0`, `w:${RELEASE}:1:2`, POST];
        const refused = [`s:${STEP}`, 'r:2027-07-03x', `w:${RELEASE}:0:3`, `w:${RELEASE}:-2:0`, 'x'];
        for (const raw of accepted) {
            expect(POST_KEY_PATTERN.test(raw), raw).toBe(true);
        }
        for (const raw of refused) {
            expect(POST_KEY_PATTERN.test(raw), raw).toBe(false);
        }
        expect(accepted.map((raw) => SLOT_KEY_PATTERN.test(raw))).toEqual([true, true, true, false]);
    });
});
