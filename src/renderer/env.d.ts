import type { InjustBridge } from '../contract/bridge';

declare module 'vue-router' {
    interface RouteMeta {
        bare?: boolean;
    }
}

declare global {
    interface Window {
        injust: InjustBridge;
    }
}

export {};
