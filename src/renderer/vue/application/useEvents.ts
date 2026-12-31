import type { Router } from 'vue-router';
import type { InjustBridge } from '../../../contract/bridge';
import type { AppEvent, MenuCommand } from '../../../contract/events';
import type { Api } from '../infrastructure/api/createApi';

type CommandHandler = () => void;

const commandHandlers = new Map<MenuCommand, Set<CommandHandler>>();
let unsubscribe: (() => void) | null = null;

export function onMenuCommand(name: MenuCommand, handler: CommandHandler): () => void {
    const handlers = commandHandlers.get(name) ?? new Set<CommandHandler>();
    handlers.add(handler);
    commandHandlers.set(name, handlers);
    return () => {
        handlers.delete(handler);
    };
}

export function installEvents(bridge: Pick<InjustBridge, 'on'>, router: Router, api: Api): void {
    unsubscribe?.();
    unsubscribe = bridge.on((event: AppEvent) => {
        switch (event.type) {
            case 'focus':
                void api.refreshAll();
                break;
            case 'navigate':
                void router.push(event.to);
                break;
            case 'command':
                commandHandlers.get(event.name)?.forEach((handler) => {
                    handler();
                });
                break;
            case 'backup-finished':
            case 'tasks-applied':
            case 'stats-changed':
                void api.refreshAll();
                break;
        }
    });
}
