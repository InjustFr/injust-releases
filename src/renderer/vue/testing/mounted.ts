import { createRenderer } from 'vue';
import { installPlugins } from './inSetup';

const { createApp } = createRenderer<object, object>({
    createElement: () => ({}),
    createText: () => ({}),
    createComment: () => ({}),
    insert: () => undefined,
    remove: () => undefined,
    setText: () => undefined,
    setElementText: () => undefined,
    parentNode: () => null,
    nextSibling: () => null,
    patchProp: () => undefined,
});

export function mounted<T>(setup: () => T): T {
    const results: T[] = [];
    const app = createApp({
        setup() {
            results.push(setup());
            return () => null;
        },
    });
    installPlugins(app);
    app.mount({});
    const [result] = results;
    if (result === undefined) {
        throw new Error('setup() did not run.');
    }
    return result;
}
