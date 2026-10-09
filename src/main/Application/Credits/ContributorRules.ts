import type { Contributor } from '../../Domain/Credits/Contributor';
import type { ContributorRepository } from '../../Domain/Credits/ContributorRepository';
import { DuplicateContributorName } from '../../Domain/Credits/Exception/DuplicateContributorName';
import { SelfAlreadyCredited } from '../../Domain/Credits/Exception/SelfAlreadyCredited';

export const ContributorRules = {
    ensureUnique(candidate: Contributor, contributors: ContributorRepository): void {
        for (const other of contributors.all().filter((existing) => existing.id() !== candidate.id())) {
            if (other.sameNameAs(candidate)) {
                throw new DuplicateContributorName(other.creditedName());
            }
            if (candidate.isSelf() && other.isSelf()) {
                throw new SelfAlreadyCredited(other.creditedName());
            }
        }
    },
};
