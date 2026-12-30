import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import type { StatSource } from './StatSource';

export type StatAliasTarget = { type: 'song'; songId: Id<'Song'> } | { type: 'post'; key: string } | { type: 'ignore' };

export interface StatAlias {
    readonly source: StatSource;
    readonly externalKey: string;
    readonly target: StatAliasTarget;
    readonly createdAt: Instant;
}

export const StatAliases = {
    keyOf(source: StatSource, externalKey: string): string {
        return `${source}|${externalKey}`;
    },
};
