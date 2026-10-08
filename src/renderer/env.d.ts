import type { InjustBridge } from '../contract/bridge';

declare global {
    interface Window {
        injust: InjustBridge;
    }
}

export {};
