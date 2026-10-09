import type { Day } from '../../Domain/Shared/Day';
import type { StatMatchContext } from '../../Domain/Stats/StatMatchContext';
import { StatSources } from '../../Domain/Stats/StatSource';
import type { CatalogIndex } from '../Catalog/CatalogIndex';

export const StatMatching = {
    context(index: CatalogIndex, today: Day): StatMatchContext {
        const plan = index.publishing(today);
        return {
            today,
            songs: index.songs().map((song) => ({
                id: song.id(),
                title: song.title(),
                versionLabel: song.metadata().versionLabel(),
                shelved: song.isShelved(),
                releaseDays: index.releasesOf(song.id()).flatMap((release) => {
                    const releaseOn = release.releaseOn();
                    return releaseOn === null ? [] : [releaseOn];
                }),
            })),
            posts: plan.posts.map((post, order) => ({
                key: post.key.toString(),
                day: post.day,
                songId: post.songId,
                status: post.status,
                order,
            })),
            platforms: index.publishingSettings.platforms.all().map((platform) => StatSources.of(platform)),
        };
    },
};
