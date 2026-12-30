import type { InjustBridge } from '../../../contract/bridge';
import { createApi, type Api } from '../infrastructure/api/createApi';
import { translateError, type Translator } from '../domain/errors/translateError';

let api: Api | null = null;

export function installApi(bridge: Pick<InjustBridge, 'invoke'>, translator: Translator): Api {
    api = createApi(bridge, (error) => translateError(error, translator));
    return api;
}

export function useApi(): Api {
    if (api === null) {
        throw new Error('The API is used before installApi().');
    }
    return api;
}
