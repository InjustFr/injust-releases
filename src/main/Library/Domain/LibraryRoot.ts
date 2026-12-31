import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { Title } from '../../Shared/Domain/Title';
import { EmptyRootName } from './Exception/EmptyRootName';
import { LibraryPath } from './LibraryPath';

export const ROOT_NAME_MAX = 60;

export interface LibraryRootState {
    readonly id: Id<'LibraryRoot'>;
    readonly name: string;
    readonly path: string;
    readonly position: number;
    readonly createdAt: Instant;
}

function nameOf(raw: string): string {
    const name = Title.normalize(raw, ROOT_NAME_MAX);
    if (name === '') {
        throw new EmptyRootName();
    }
    return name;
}

function pathOf(raw: string): string {
    const path = LibraryPath.normalize(raw);
    if (!path.startsWith('/')) {
        throw new RangeError(`A library folder needs an absolute path: ${raw}`);
    }
    return path;
}

export class LibraryRoot {
    private constructor(private state: LibraryRootState) {}

    static create(id: Id<'LibraryRoot'>, name: string, path: string, position: number, now: Instant): LibraryRoot {
        return new LibraryRoot({ id, name: nameOf(name), path: pathOf(path), position, createdAt: now });
    }

    static restore(state: LibraryRootState): LibraryRoot {
        return new LibraryRoot({ ...state });
    }

    static normalizeName(raw: string): string {
        return nameOf(raw);
    }

    toState(): LibraryRootState {
        return { ...this.state };
    }

    id(): Id<'LibraryRoot'> {
        return this.state.id;
    }

    name(): string {
        return this.state.name;
    }

    path(): string {
        return this.state.path;
    }

    position(): number {
        return this.state.position;
    }

    createdAt(): Instant {
        return this.state.createdAt;
    }

    rename(name: string): void {
        this.state = { ...this.state, name: nameOf(name) };
    }

    moveTo(path: string): void {
        this.state = { ...this.state, path: pathOf(path) };
    }

    contains(path: string): boolean {
        return LibraryPath.isInside(path, this.state.path);
    }

    relativize(path: string): string {
        return LibraryPath.relative(path, this.state.path);
    }

    resolve(relativePath: string): string {
        return LibraryPath.resolve(this.state.path, relativePath);
    }
}
