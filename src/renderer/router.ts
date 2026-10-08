import { createRouter, createWebHashHistory } from 'vue-router';
import CreditsPage from './vue/pages/CreditsPage.vue';
import LibraryPage from './vue/pages/LibraryPage.vue';
import NextPage from './vue/pages/NextPage.vue';
import NotFoundPage from './vue/pages/NotFoundPage.vue';
import ReleasePage from './vue/pages/ReleasePage.vue';
import ReleasesPage from './vue/pages/ReleasesPage.vue';
import SettingsPage from './vue/pages/SettingsPage.vue';
import SongPage from './vue/pages/SongPage.vue';
import SongsPage from './vue/pages/SongsPage.vue';

export const router = createRouter({
    history: createWebHashHistory(),
    routes: [
        { path: '/', redirect: '/next' },
        { path: '/next', name: 'next', component: NextPage },
        { path: '/releases', name: 'releases', component: ReleasesPage },
        { path: '/releases/:id', name: 'release', component: ReleasePage },
        { path: '/songs', name: 'songs', component: SongsPage },
        { path: '/songs/:id', name: 'song', component: SongPage },
        { path: '/library', name: 'library', component: LibraryPage },
        { path: '/settings', name: 'settings', component: SettingsPage },
        { path: '/credits', name: 'credits', component: CreditsPage },
        { path: '/:path(.*)*', name: 'not-found', component: NotFoundPage },
    ],
    scrollBehavior: () => {
        document.getElementById('main')?.scrollTo({ top: 0 });
        return false;
    },
});
