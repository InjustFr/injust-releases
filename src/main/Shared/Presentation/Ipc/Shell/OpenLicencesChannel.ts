import type { Licence } from '../../../../../contract/channels';
import type { Shell } from '../../Native/Shell';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, object } from '../Payload';

export const LICENCES = ['electron', 'chromium'] as const satisfies readonly Licence[];

export const openLicencesChannel = (shell: Shell, files: Readonly<Record<Licence, string>>): Channel<'open-licences'> =>
    defineChannel({
        name: 'open-licences',
        schema: object({ which: choice(LICENCES) }),
        run: async (input) => {
            await shell.open(files[input.which]);
            return null;
        },
    });
