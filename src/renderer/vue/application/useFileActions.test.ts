import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBridge, Refusal } from '../testing/fakeBridge';
import { fileLink } from '../testing/fixtures';
import { inSetup } from '../testing/inSetup';
import { useFileActions } from './useFileActions';
import { useToast } from './useToast';

beforeEach(() => {
    useToast().toasts.splice(0);
});

describe('chooseFinal', () => {
    const master = fileLink({ id: 'link', version: 3 });

    it('sends the song it is given and names the version', async () => {
        const bridge = fakeBridge();
        const actions = await inSetup(useFileActions);
        await actions.chooseFinal('song', master);
        expect(bridge.sent).toEqual([['choose-final-master', { songId: 'song', linkId: 'link' }]]);
        expect(useToast().toasts).toMatchObject([{ type: 'success', message: expect.stringContaining('3') as string }]);
    });

    it('shows only the refusal', async () => {
        fakeBridge({ 'choose-final-master': () => new Refusal('file.gone') });
        const actions = await inSetup(useFileActions);
        await actions.chooseFinal('song', master);
        expect(useToast().toasts).toMatchObject([{ type: 'error', message: 'Refused' }]);
    });
});
