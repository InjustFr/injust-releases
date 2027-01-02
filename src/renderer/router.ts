import { createRouter, createWebHashHistory } from 'vue-router';
import CreditsPage from './vue/presentation/pages/CreditsPage.vue';
import IdeaReviewPage from './vue/presentation/pages/IdeaReviewPage.vue';
import LibraryPage from './vue/presentation/pages/LibraryPage.vue';
import NextPage from './vue/presentation/pages/NextPage.vue';
import NotFoundPage from './vue/presentation/pages/NotFoundPage.vue';
import PublishingPage from './vue/presentation/pages/PublishingPage.vue';
import ReleasePage from './vue/presentation/pages/ReleasePage.vue';
import ReleasesPage from './vue/presentation/pages/ReleasesPage.vue';
import SettingsPage from './vue/presentation/pages/SettingsPage.vue';
import SongPage from './vue/presentation/pages/SongPage.vue';
import SongsPage from './vue/presentation/pages/SongsPage.vue';
import WelcomePage from './vue/presentation/pages/WelcomePage.vue';
import { currentSession } from './vue/application/useSession';

export const router = createRouter({
    history: createWebHashHistory(),
    routes: [
        { path: '/', redirect: '/next' },
        { path: '/welcome', name: 'welcome', component: WelcomePage, meta: { bare: true } },
        { path: '/next', name: 'next', component: NextPage },
        { path: '/releases', name: 'releases', component: ReleasesPage },
        { path: '/releases/:id', name: 'release', component: ReleasePage },
        { path: '/songs', name: 'songs', component: SongsPage },
        { path: '/songs/review', name: 'idea-review', component: IdeaReviewPage },
        { path: '/songs/:id', name: 'song', component: SongPage },
        { path: '/publishing', name: 'publishing', component: PublishingPage },
        { path: '/library', name: 'library', component: LibraryPage },
        { path: '/settings', name: 'settings', component: SettingsPage },
        { path: '/credits', name: 'credits', component: CreditsPage },
        { path: '/:path(.*)*', name: 'not-found', component: NotFoundPage },
    ],
    scrollBehavior: (to, from) => {
        const innerTab = to.path === from.path && to.query['tab'] === from.query['tab'] && to.query['view'] !== from.query['view'];
        if (!innerTab) {
            document.getElementById('main')?.scrollTo({ top: 0 });
        }
        return false;
    },
});

const OPEN_DURING_ONBOARDING = new Set(['welcome', 'credits']);

router.beforeEach((to) => {
    const session = currentSession();
    if (session === null) {
        return true;
    }
    if (!session.onboarded && !OPEN_DURING_ONBOARDING.has(String(to.name))) {
        return { name: 'welcome' };
    }
    if (session.onboarded && to.name === 'welcome') {
        return { name: 'next' };
    }
    return true;
});
