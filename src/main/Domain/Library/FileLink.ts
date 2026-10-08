import type { Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';
import { Title } from '../Shared/Title';
import { KindNotAllowedHere } from './Exception/KindNotAllowedHere';
import type { FileKind } from './FileKind';
import { FileKindPolicy } from './FileKindPolicy';
import type { LibraryRoot } from './LibraryRoot';
import { LinkLocation } from './LinkLocation';
import type { LinkTarget } from './LinkTarget';
import { MasterVersion } from './MasterVersion';

export const LINK_LABEL_MAX = 120;

export interface FileLinkState {
    readonly id: Id<'FileLink'>;
    readonly location: LinkLocation;
    readonly isDirectory: boolean;
    readonly kind: FileKind;
    readonly label: string | null;
    readonly version: number | null;
    readonly target: LinkTarget;
    readonly addedAt: Instant;
}

function ensureAllowed(kind: FileKind, target: LinkTarget): void {
    if (!FileKindPolicy.allows(kind, target.type)) {
        throw new KindNotAllowedHere(kind, target.type);
    }
}

export class FileLink {
    private constructor(private state: FileLinkState) {}

    static create(
        id: Id<'FileLink'>,
        location: LinkLocation,
        isDirectory: boolean,
        kind: FileKind,
        target: LinkTarget,
        version: number | null,
        now: Instant,
    ): FileLink {
        ensureAllowed(kind, target);
        return new FileLink({
            id,
            location,
            isDirectory,
            kind,
            label: null,
            version: MasterVersion.of(version),
            target: { ...target },
            addedAt: now,
        });
    }

    static restore(state: FileLinkState): FileLink {
        return new FileLink({ ...state, target: { ...state.target } });
    }

    toState(): FileLinkState {
        return { ...this.state, target: { ...this.state.target } };
    }

    id(): Id<'FileLink'> {
        return this.state.id;
    }

    location(): LinkLocation {
        return this.state.location;
    }

    isDirectory(): boolean {
        return this.state.isDirectory;
    }

    kind(): FileKind {
        return this.state.kind;
    }

    label(): string | null {
        return this.state.label;
    }

    version(): number | null {
        return this.state.version;
    }

    target(): LinkTarget {
        return this.state.target;
    }

    addedAt(): Instant {
        return this.state.addedAt;
    }

    rootId(): Id<'LibraryRoot'> | null {
        return this.state.location.kind === 'rooted' ? this.state.location.rootId : null;
    }

    isAt(location: LinkLocation): boolean {
        return LinkLocation.equals(this.state.location, location);
    }

    isOn(target: LinkTarget): boolean {
        return this.state.target.type === target.type && this.state.target.id === target.id;
    }

    relink(location: LinkLocation, isDirectory: boolean): void {
        this.state = { ...this.state, location, isDirectory };
    }

    relabel(label: string | null): void {
        const normalized = label === null ? '' : Title.normalize(label, LINK_LABEL_MAX);
        this.state = { ...this.state, label: normalized === '' ? null : normalized };
    }

    reclassify(kind: FileKind): void {
        ensureAllowed(kind, this.state.target);
        this.state = { ...this.state, kind };
    }

    numbered(version: number | null): void {
        this.state = { ...this.state, version: MasterVersion.of(version) };
    }

    retarget(target: LinkTarget): void {
        ensureAllowed(this.state.kind, target);
        this.state = { ...this.state, target: { ...target } };
    }

    rebase(root: LibraryRoot | null, resolvedPath: string): void {
        const location = root === null ? LinkLocation.absolute(resolvedPath) : LinkLocation.in(root, resolvedPath);
        this.state = { ...this.state, location };
    }
}
