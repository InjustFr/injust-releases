import type { Instant } from '../../Shared/Domain/Instant';
import type { FileLink } from '../Domain/FileLink';

export interface LinkChoices {
    recheck(link: FileLink, now: Instant): void;
}
