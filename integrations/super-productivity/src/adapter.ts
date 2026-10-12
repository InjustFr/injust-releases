import { SP_JOURNAL_FILE } from '../../../src/contract/taskFeed';
import { copyFor, fill, type Copy } from './copy';
import { Bridge, HORIZONS, stateFrom, type PluginState, type Status } from './core';
import { BRIDGE_PATH, FEED_PATH, READ_SCRIPT, STAT_SCRIPT, WRITE_ATOMIC_SCRIPT } from './scripts';
import type { FilePort, FileStamp, SpApi, UiPort } from './types';

interface NodeScriptResult {
    success: boolean;
    result?: unknown;
    error?: unknown;
}

interface HookPayload {
    taskId?: string;
    taskIds?: string[];
}

interface PluginHost extends SpApi {
    cfg?: { appVersion?: string };
    registerHook(hook: string, handler: (payload: HookPayload) => void): void;
    registerMenuEntry(entry: { label: string; icon?: string; onClick: () => void }): void;
    showIndexHtmlAsView(): void;
    showSnack(snack: { msg: string; type?: 'SUCCESS' | 'ERROR' | 'WARNING' | 'INFO' }): void;
    openDialog(dialog: {
        htmlContent?: string;
        buttons?: { label: string; color?: 'primary' | 'warn'; onClick: () => void }[];
    }): Promise<void>;
    persistDataSynced(data: string): Promise<void>;
    loadSyncedData(): Promise<string | null>;
    executeNodeScript?(request: { script: string; args?: unknown[]; timeout?: number }): Promise<NodeScriptResult>;
    onMessage?(handler: (message: unknown) => Promise<unknown>): void;
    onWindowFocusChange?(handler: (focused: boolean) => void): void;
    getCurrentLanguage?(): string;
}

declare const PluginAPI: PluginHost;

const CYCLE_MS = 60_000;
const HOOK_DELAY_MS = 2000;
const PERSIST_DELAY_MS = 2000;
const SCRIPT_TIMEOUT_MS = 5000;

const host = PluginAPI;

function randomToken(length: number): string {
    const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const values = new Uint32Array(length);
    globalThis.crypto.getRandomValues(values);
    return [...values].map((value) => alphabet[value % alphabet.length] ?? 'a').join('');
}

async function runScript(script: string, args: unknown[]): Promise<unknown> {
    if (host.executeNodeScript === undefined) {
        return null;
    }
    const result = await host.executeNodeScript({ script, args, timeout: SCRIPT_TIMEOUT_MS });
    return result.success ? (result.result ?? null) : null;
}

const files: FilePort = {
    async statFeed(): Promise<FileStamp | null> {
        const stamp = await runScript(STAT_SCRIPT, [[...FEED_PATH]]);
        return typeof stamp === 'object' && stamp !== null ? (stamp as FileStamp) : null;
    },
    async readFeed(): Promise<string | null> {
        const text = await runScript(READ_SCRIPT, [[...FEED_PATH]]);
        return typeof text === 'string' ? text : null;
    },
    async writeJournal(text: string): Promise<void> {
        await runScript(WRITE_ATOMIC_SCRIPT, [[...BRIDGE_PATH], SP_JOURNAL_FILE, text, randomToken(12)]);
    },
};

function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/gu, (character) => `&#${String(character.charCodeAt(0))};`);
}

function language(): string {
    return host.getCurrentLanguage?.() ?? 'en';
}

function copy(): Copy {
    return copyFor(language());
}

const ui: UiPort = {
    snack(message: string): void {
        host.showSnack({ msg: message, type: 'WARNING' });
    },
    askSkip(title: string): Promise<boolean> {
        const text = copy();
        return new Promise((resolve) => {
            let answered = false;
            const answer = (skip: boolean): void => {
                if (!answered) {
                    answered = true;
                    resolve(skip);
                }
            };
            void host
                .openDialog({
                    htmlContent: `<p>${escapeHtml(fill(text.skipAsk, { title }))}</p>`,
                    buttons: [
                        {
                            label: text.onlyHere,
                            onClick: () => {
                                answer(false);
                            },
                        },
                        {
                            label: text.skipInInjust,
                            color: 'primary',
                            onClick: () => {
                                answer(true);
                            },
                        },
                    ],
                })
                .then(() => {
                    answer(false);
                });
        });
    },
};

async function start(): Promise<void> {
    const state: PluginState = stateFrom(await host.loadSyncedData(), () => randomToken(8));
    const bridge = new Bridge(host, files, ui, state, copy(), { sp: host.cfg?.appVersion ?? '' });
    let running: Promise<Status> | null = null;
    let soon: ReturnType<typeof setTimeout> | null = null;
    let persistTimer: ReturnType<typeof setTimeout> | null = null;

    const persist = (): void => {
        if (persistTimer !== null) {
            return;
        }
        persistTimer = setTimeout(() => {
            persistTimer = null;
            host.persistDataSynced(JSON.stringify(state)).catch(() => {
                persist();
            });
        }, PERSIST_DELAY_MS);
    };

    const cycle = async (before?: () => Promise<void>): Promise<Status> => {
        if (running !== null && before === undefined) {
            return running;
        }
        while (running !== null) {
            await running;
        }
        running = Promise.resolve()
            .then(before)
            .then(() => bridge.cycle(Date.now()))
            .catch(() => bridge.status)
            .finally(() => {
                running = null;
                persist();
            });
        return running;
    };

    const later = (delay: number): void => {
        if (soon !== null) {
            clearTimeout(soon);
        }
        soon = setTimeout(() => {
            soon = null;
            void cycle();
        }, delay);
    };

    host.registerHook('taskComplete', (payload) => {
        if (payload.taskId !== undefined && bridge.isMapped(payload.taskId)) {
            later(HOOK_DELAY_MS);
        }
    });
    host.registerHook('taskUpdate', (payload) => {
        if (payload.taskId !== undefined && bridge.isMapped(payload.taskId)) {
            later(HOOK_DELAY_MS);
        }
    });
    host.registerHook('taskDelete', (payload) => {
        const ids = [...(payload.taskIds ?? []), ...(payload.taskId === undefined ? [] : [payload.taskId])];
        const now = Date.now();
        for (const id of ids) {
            bridge.noteDeleted(id, now);
        }
        if (ids.length > 0) {
            later(10_500);
        }
    });
    host.registerMenuEntry({
        label: copy().menu,
        onClick: () => {
            host.showIndexHtmlAsView();
        },
    });
    host.onWindowFocusChange?.((focused) => {
        if (focused) {
            later(0);
        }
    });
    host.onMessage?.(async (message) => {
        const request = (typeof message === 'object' && message !== null ? message : {}) as Record<string, unknown>;
        switch (request['op']) {
            case 'sync':
                await cycle();
                break;
            case 'settings': {
                const horizon = request['horizonDays'];
                if (horizon === null || (typeof horizon === 'number' && HORIZONS.includes(horizon))) {
                    state.settings.horizonDays = horizon;
                }
                if (typeof request['studio'] === 'boolean') {
                    state.settings.studio = request['studio'];
                }
                const projectId = request['projectId'];
                await cycle(typeof projectId === 'string' ? () => bridge.useProject(projectId) : undefined);
                break;
            }
            case 'recreate':
                await cycle(() => bridge.useProject(null));
                break;
            case 'stop':
                state.paused = 'stopped';
                await cycle();
                break;
            case 'resume':
                state.paused = null;
                await cycle();
                break;
            case 'deleteKept':
                if (typeof request['item'] === 'string') {
                    await bridge.deleteKept(request['item']);
                    persist();
                }
                break;
        }
        return {
            copy: copy(),
            status: bridge.status,
            settings: state.settings,
            projectId: state.projectId,
            projects: await host.getAllProjects(),
            kept: state.kept,
        };
    });
    setInterval(() => {
        void cycle();
    }, CYCLE_MS);
    await cycle();
}

void start();
