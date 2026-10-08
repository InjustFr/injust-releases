import { createApp } from 'vue';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import AppShell from './vue/layouts/AppShell.vue';
import { installApi } from './vue/composables/useApi';
import { installEvents } from './vue/composables/useEvents';
import { translatorOf } from './vue/composables/useTranslator';
import { loadSession } from './vue/composables/useSession';
import { createI18nFor } from './vue/i18n/index';
import { router } from './router';

const session = await loadSession();
document.documentElement.lang = session.language;

const i18n = createI18nFor(session.language);
const api = installApi(window.injust, translatorOf({ t: (key, params) => i18n.global.t(key, params), te: (key) => i18n.global.te(key) }));
installEvents(window.injust, router, api);

createApp(AppShell).use(i18n).use(router).mount('#app');
