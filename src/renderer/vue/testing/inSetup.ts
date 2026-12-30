import { createSSRApp, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { renderToString } from 'vue/server-renderer';
import { createI18nFor } from '../i18n/index';

export async function inSetup<T>(setup: () => T): Promise<T> {
    const results: T[] = [];
    const app = createSSRApp({
        setup() {
            results.push(setup());
            return () => h('div');
        },
    });
    app.use(createI18nFor('en'));
    app.use(createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { render: () => null } }] }));
    await renderToString(app);
    const [result] = results;
    if (result === undefined) {
        throw new Error('setup() did not run.');
    }
    return result;
}
