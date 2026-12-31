import { Coad } from '../../../Domain/Coad';
import { Contributor } from '../../../Domain/Contributor';
import type { ContributorRepository } from '../../../Domain/ContributorRepository';
import { Ipi } from '../../../Domain/Ipi';
import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import type { ContributorRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import type { SqliteDatabase, SqlParams } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const SELECT = 'SELECT id, credited_name, legal_name, is_self, sacem_member, ipi, coad, created_at, updated_at FROM contributors';

function contributorOf(row: ContributorRow): Contributor {
    return Contributor.restore({
        id: row.id as Id<'Contributor'>,
        creditedName: row.credited_name,
        legalName: row.legal_name,
        isSelf: row.is_self === 1,
        sacemMember: row.sacem_member === 1,
        ipi: row.ipi === null ? null : Ipi.of(row.ipi),
        coad: row.coad === null ? null : Coad.of(row.coad),
        createdAt: Instant.of(row.created_at),
        updatedAt: Instant.of(row.updated_at),
    });
}

function params(contributor: Contributor): SqlParams {
    const state = contributor.toState();
    return {
        id: state.id,
        creditedName: state.creditedName,
        legalName: state.legalName,
        isSelf: state.isSelf ? 1 : 0,
        sacemMember: state.sacemMember ? 1 : 0,
        ipi: state.ipi?.toString() ?? null,
        coad: state.coad?.toString() ?? null,
        createdAt: state.createdAt.toString(),
        updatedAt: state.updatedAt.toString(),
    };
}

export class SqliteContributorRepository implements ContributorRepository {
    constructor(private readonly database: SqliteDatabase) {}

    get(id: Id<'Contributor'>): Contributor {
        const row = this.database.get<ContributorRow>(`${SELECT} WHERE id = :id`, { id });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.Contributor, id);
        }
        return contributorOf(row);
    }

    all(): Contributor[] {
        return this.database.all<ContributorRow>(`${SELECT} ORDER BY created_at, id`).map(contributorOf);
    }

    add(contributor: Contributor): void {
        this.database.run(
            `INSERT INTO contributors (id, credited_name, legal_name, is_self, sacem_member, ipi, coad, created_at, updated_at)
                VALUES (:id, :creditedName, :legalName, :isSelf, :sacemMember, :ipi, :coad, :createdAt, :updatedAt)`,
            params(contributor),
        );
    }

    save(contributor: Contributor): void {
        const changed = this.database.run(
            `UPDATE contributors SET credited_name = :creditedName, legal_name = :legalName, is_self = :isSelf, sacem_member = :sacemMember,
                ipi = :ipi, coad = :coad, created_at = :createdAt, updated_at = :updatedAt WHERE id = :id`,
            params(contributor),
        );
        if (changed === 0) {
            throw new NotFound(NotFoundSubject.Contributor, contributor.id());
        }
    }

    remove(contributor: Contributor): void {
        this.database.run('DELETE FROM contributors WHERE id = :id', { id: contributor.id() });
    }

    creditCount(id: Id<'Contributor'>): number {
        return (
            this.database.get<{ n: number }>(
                `SELECT count(*) AS n FROM (SELECT song_id FROM song_writers WHERE contributor_id = :id
                    UNION SELECT song_id FROM song_credits WHERE contributor_id = :id)`,
                { id },
            )?.n ?? 0
        );
    }

    featuredCount(id: Id<'Contributor'>): number {
        return (
            this.database.get<{ n: number }>(`SELECT count(*) AS n FROM song_credits WHERE contributor_id = :id AND role = 'featured'`, {
                id,
            })?.n ?? 0
        );
    }
}
