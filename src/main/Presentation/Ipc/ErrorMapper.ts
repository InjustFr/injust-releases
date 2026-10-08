import * as v from 'valibot';
import type { ErrorView } from '../../../contract/envelope';
import type { Logger } from '../../Application/Logger';
import { DomainException } from '../../Domain/Shared/Exception/DomainException';

export const forbidden = (): ErrorView => ({ type: 'shared.forbidden', params: {}, violations: [] });

export class ErrorMapper {
    constructor(private readonly logger: Logger) {}

    of(error: unknown, channel: string): ErrorView {
        if (error instanceof DomainException) {
            return { type: error.key, params: { ...error.params }, violations: [] };
        }
        if (error instanceof v.ValiError) {
            const issues = error.issues as v.BaseIssue<unknown>[];
            return {
                type: 'validation',
                params: {},
                violations: issues.map((issue) => ({ path: v.getDotPath(issue) ?? '', key: issue.message })),
            };
        }
        this.logger.error(`Channel ${channel} failed`, error);
        return { type: 'shared.unexpected', params: {}, violations: [] };
    }
}
