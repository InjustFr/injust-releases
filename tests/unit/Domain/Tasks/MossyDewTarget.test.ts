import { describe, expect, it } from 'vitest';
import { InvalidMossyDewUrl } from '../../../../src/main/Domain/Tasks/Exception/InvalidMossyDewUrl';
import { MossyDewTokenMissing } from '../../../../src/main/Domain/Tasks/Exception/MossyDewTokenMissing';
import { MossyDewUrl } from '../../../../src/main/Domain/Tasks/MossyDewUrl';
import { TaskSharing } from '../../../../src/main/Domain/Tasks/TaskSharing';
import { TaskTarget } from '../../../../src/main/Domain/Tasks/TaskTarget';

describe('MossyDew target (T14, T15)', () => {
    it('takes an https address, or http on this Mac only, without its trailing slash', () => {
        expect(MossyDewUrl.of(' https://mossydew.mossyleaf.studio/ ').toString()).toBe('https://mossydew.mossyleaf.studio');
        expect(MossyDewUrl.of('http://localhost:8090').toString()).toBe('http://localhost:8090');
        expect(MossyDewUrl.of('http://127.0.0.1:8090/app').toString()).toBe('http://127.0.0.1:8090/app');
        for (const raw of [
            '',
            'mossydew.mossyleaf.studio',
            'http://mossydew.mossyleaf.studio',
            'http://192.168.1.10:8090',
            'ftp://mossydew.mossyleaf.studio',
            'https://louis:secret@mossydew.mossyleaf.studio',
            'https://mossydew.mossyleaf.studio/?token=1',
            `https://mossydew.mossyleaf.studio/${'a'.repeat(500)}`,
        ]) {
            expect(() => MossyDewUrl.of(raw), raw).toThrow(InvalidMossyDewUrl);
        }
    });

    it('needs an address and a token before it targets MossyDew, and keeps them when it targets Super Productivity again', () => {
        const sharing = TaskSharing.create('I'.repeat(26));
        expect(sharing.target()).toBe(TaskTarget.SuperProductivity);
        expect(() => {
            sharing.retarget(TaskTarget.MossyDew, null, 'sealed');
        }).toThrow(InvalidMossyDewUrl);
        expect(() => {
            sharing.retarget(TaskTarget.MossyDew, MossyDewUrl.of('https://mossydew.mossyleaf.studio'), null);
        }).toThrow(MossyDewTokenMissing);
        sharing.retarget(TaskTarget.MossyDew, MossyDewUrl.of('https://mossydew.mossyleaf.studio'), 'sealed');
        expect(sharing.mossydew()).toEqual({ url: 'https://mossydew.mossyleaf.studio', token: 'sealed' });
        sharing.retarget(TaskTarget.SuperProductivity, null, null);
        expect(sharing.target()).toBe(TaskTarget.SuperProductivity);
        sharing.retarget(TaskTarget.MossyDew, null, null);
        expect(sharing.mossydew()).toEqual({ url: 'https://mossydew.mossyleaf.studio', token: 'sealed' });
        expect(sharing.instanceId()).toBe('I'.repeat(26));
    });
});
