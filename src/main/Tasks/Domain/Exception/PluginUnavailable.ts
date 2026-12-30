import { InvalidTaskSharing } from './InvalidTaskSharing';

export class PluginUnavailable extends InvalidTaskSharing {
    constructor() {
        super('tasks.plugin_unavailable');
    }
}
