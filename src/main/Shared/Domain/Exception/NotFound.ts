import { DomainException } from './DomainException';

export const NotFoundSubject = {
    Release: 'release',
    Song: 'song',
    Stage: 'stage',
    Step: 'step',
    File: 'file',
    Root: 'root',
    Post: 'post',
    StatImport: 'stat_import',
    StatRow: 'stat_row',
    Contributor: 'contributor',
    Clip: 'clip',
    Shoot: 'shoot',
    Series: 'series',
} as const;
export type NotFoundSubject = (typeof NotFoundSubject)[keyof typeof NotFoundSubject];

export class NotFound extends DomainException {
    constructor(
        readonly subject: NotFoundSubject,
        id: string,
    ) {
        super(`shared.not_found.${subject}`, { id });
    }
}
