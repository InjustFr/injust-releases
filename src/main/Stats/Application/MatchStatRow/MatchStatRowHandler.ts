import type { StatsView } from '../../../../contract/views';
import { PostKey } from '../../../Publishing/Domain/PostKey';
import type { PostRepository } from '../../../Publishing/Domain/PostRepository';
import { NotFound, NotFoundSubject } from '../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../Shared/Domain/Id';
import { StatRowNotMatchable } from '../../Domain/Exception/StatRowNotMatchable';
import type { StatAliasTarget } from '../../Domain/StatAlias';
import { StatMatch } from '../../Domain/StatMatch';
import type { StatRow } from '../../Domain/StatRow';
import type { StatsRepository } from '../../Domain/StatsRepository';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { keepMatchedPosts } from '../KeepMatchedPosts';
import type { ShowStatsHandler } from '../ShowStats/ShowStatsHandler';
import type { MatchStatRow } from './MatchStatRow';

const parseKey = (raw: string): PostKey => {
    try {
        return PostKey.parse(raw);
    } catch {
        throw new NotFound(NotFoundSubject.Post, raw);
    }
};

export class MatchStatRowHandler {
    constructor(
        private readonly catalog: CatalogReader,
        private readonly stats: StatsRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowStatsHandler,
    ) {}

    handle(command: MatchStatRow): StatsView {
        this.transaction.run(() => {
            const row = this.stats.row(command.rowId);
            const index = new CatalogIndex(this.catalog.snapshot());
            let target: StatAliasTarget;
            let postSong: Id<'Song'> | null = null;
            if (command.to.type === 'song') {
                index.song(command.to.songId);
                target = { type: 'song', songId: command.to.songId };
            } else if (command.to.type === 'post') {
                const planned = index.publishing(this.today.date()).post(parseKey(command.to.key));
                if (planned === null) {
                    throw new NotFound(NotFoundSubject.Post, command.to.key);
                }
                if (!row.isVideo()) {
                    throw new StatRowNotMatchable();
                }
                target = { type: 'post', key: planned.key.toString() };
                postSong = planned.songId;
            } else {
                target = { type: 'ignore' };
            }
            this.stats.saveAlias({ source: row.source(), externalKey: row.externalKey(), target, createdAt: this.today.now() });
            for (const sibling of this.stats.rowsWithKey(row.source(), row.externalKey())) {
                this.apply(sibling, target, postSong, sibling.id() === row.id() ? StatMatch.Manual : StatMatch.Alias);
            }
            if (target.type === 'post') {
                this.release(row, target.key);
                keepMatchedPosts(this.stats.rowsWithKey(row.source(), row.externalKey()), this.posts, this.today.now());
            }
        });
        return this.show.handle();
    }

    private apply(row: StatRow, target: StatAliasTarget, postSong: Id<'Song'> | null, how: StatMatch): void {
        if (target.type === 'song') {
            row.matchSong(target.songId, how);
        } else if (target.type === 'post') {
            row.matchPost(target.key, postSong, how);
        } else {
            row.ignore();
        }
        this.stats.saveRow(row);
    }

    private release(row: StatRow, key: string): void {
        for (const other of this.stats.rowsWithPost(row.source(), key)) {
            if (other.externalKey() !== row.externalKey() && other.match() === StatMatch.Auto) {
                other.settle({ match: StatMatch.None, songId: null, postKey: null });
                this.stats.saveRow(other);
            }
        }
    }
}
