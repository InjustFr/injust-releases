import type { Id } from '../../../Shared/Domain/Id';

export type MatchStatRowTarget = { type: 'song'; songId: Id<'Song'> } | { type: 'post'; key: string } | { type: 'ignore' };

export interface MatchStatRow {
    readonly rowId: Id<'StatRow'>;
    readonly to: MatchStatRowTarget;
}
