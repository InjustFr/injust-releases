import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { Coad } from './Coad';
import { CreditedName } from './CreditedName';
import { Ipi } from './Ipi';
import { LegalName } from './LegalName';

export interface ContributorInput {
    creditedName: string;
    legalName: string | null;
    isSelf: boolean;
    sacemMember: boolean;
    ipi: string | null;
    coad: string | null;
}

export interface ContributorState {
    id: Id<'Contributor'>;
    creditedName: string;
    legalName: string | null;
    isSelf: boolean;
    sacemMember: boolean;
    ipi: Ipi | null;
    coad: Coad | null;
    createdAt: Instant;
    updatedAt: Instant;
}

type ContributorFields = Omit<ContributorState, 'id' | 'createdAt' | 'updatedAt'>;

const blank = (raw: string | null): string | null => (raw === null || raw.trim() === '' ? null : raw);

function fieldsOf(input: ContributorInput): ContributorFields {
    const ipi = blank(input.ipi);
    const coad = blank(input.coad);
    return {
        creditedName: CreditedName.of(input.creditedName),
        legalName: LegalName.of(input.legalName),
        isSelf: input.isSelf,
        sacemMember: input.sacemMember,
        ipi: ipi === null ? null : Ipi.of(ipi),
        coad: coad === null ? null : Coad.of(coad),
    };
}

export class Contributor {
    private constructor(private state: ContributorState) {}

    static create(id: Id<'Contributor'>, input: ContributorInput, now: Instant): Contributor {
        return new Contributor({ id, ...fieldsOf(input), createdAt: now, updatedAt: now });
    }

    static restore(state: ContributorState): Contributor {
        return new Contributor({ ...state });
    }

    toState(): ContributorState {
        return { ...this.state };
    }

    edit(input: ContributorInput, now: Instant): void {
        this.state = { ...this.state, ...fieldsOf(input), updatedAt: now };
    }

    id(): Id<'Contributor'> {
        return this.state.id;
    }

    creditedName(): string {
        return this.state.creditedName;
    }

    legalName(): string | null {
        return this.state.legalName;
    }

    isSelf(): boolean {
        return this.state.isSelf;
    }

    isSacemMember(): boolean {
        return this.state.sacemMember;
    }

    ipi(): Ipi | null {
        return this.state.ipi;
    }

    coad(): Coad | null {
        return this.state.coad;
    }

    createdAt(): Instant {
        return this.state.createdAt;
    }

    sameNameAs(other: Contributor): boolean {
        return CreditedName.same(this.state.creditedName, other.state.creditedName);
    }
}
