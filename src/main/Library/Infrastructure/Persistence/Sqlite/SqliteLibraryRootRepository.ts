import { LibraryRoot } from '../../../Domain/LibraryRoot';
import type { LibraryRootRepository } from '../../../Domain/LibraryRootRepository';
import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import type { LibraryRootRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import type { SqliteDatabase, SqlParams } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const SELECT = 'SELECT id, name, path, position, created_at FROM library_roots';

const rootOf = (row: LibraryRootRow): LibraryRoot =>
    LibraryRoot.restore({
        id: row.id as Id<'LibraryRoot'>,
        name: row.name,
        path: row.path,
        position: row.position,
        createdAt: Instant.of(row.created_at),
    });

function params(root: LibraryRoot): SqlParams {
    const state = root.toState();
    return { id: state.id, name: state.name, path: state.path, position: state.position, createdAt: state.createdAt.toString() };
}

export class SqliteLibraryRootRepository implements LibraryRootRepository {
    constructor(private readonly database: SqliteDatabase) {}

    add(root: LibraryRoot): void {
        this.database.run(
            'INSERT INTO library_roots (id, name, path, position, created_at) VALUES (:id, :name, :path, :position, :createdAt)',
            params(root),
        );
    }

    save(root: LibraryRoot): void {
        const changed = this.database.run(
            'UPDATE library_roots SET name = :name, path = :path, position = :position, created_at = :createdAt WHERE id = :id',
            params(root),
        );
        if (changed === 0) {
            throw new NotFound(NotFoundSubject.Root, root.id());
        }
    }

    remove(root: LibraryRoot): void {
        this.database.run('DELETE FROM library_roots WHERE id = :id', { id: root.id() });
    }

    get(id: Id<'LibraryRoot'>): LibraryRoot {
        const row = this.database.get<LibraryRootRow>(`${SELECT} WHERE id = :id`, { id });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.Root, id);
        }
        return rootOf(row);
    }

    all(): LibraryRoot[] {
        return this.database.all<LibraryRootRow>(`${SELECT} ORDER BY position, id`).map(rootOf);
    }
}
