import type { Licence } from '../../../contract/channels';
import { useApi } from './useApi';
import { useSubmit } from './useSubmit';

export function useLicences() {
    const api = useApi();

    const { fail } = useSubmit();

    return {
        openLicence: (url: string): void => {
            api.act('open-external', { url }).catch(fail);
        },
        openBundled: (which: Licence): void => {
            api.act('open-licences', { which }).catch(fail);
        },
    };
}
