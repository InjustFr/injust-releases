import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { CHANNELS, EVENT_CHANNEL } from '../contract/channels';
import type { InjustBridge } from '../contract/bridge';
import type { AppEvent } from '../contract/events';

const allowed = new Set<string>(Object.keys(CHANNELS));

const bridge: InjustBridge = {
    invoke: (channel, request) =>
        allowed.has(channel) ? ipcRenderer.invoke(channel, request) : Promise.reject(new Error(`Unknown channel ${channel}`)),
    on: (listener) => {
        const wrapped = (_event: Electron.IpcRendererEvent, payload: unknown): void => {
            listener(payload as AppEvent);
        };
        ipcRenderer.on(EVENT_CHANNEL, wrapped);
        return () => {
            ipcRenderer.removeListener(EVENT_CHANNEL, wrapped);
        };
    },
    pathForFile: (file) => webUtils.getPathForFile(file),
};

contextBridge.exposeInMainWorld('injust', bridge);
