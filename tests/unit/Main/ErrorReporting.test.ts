import { describe, expect, it } from 'vitest';
import { errorReportingOptions } from '../../../src/main/ErrorReporting';

describe('error reporting', () => {
    it('stays off when the app is not packaged', () => {
        expect(errorReportingOptions(false, '1.0.0')).toBeNull();
    });

    it('reports the app version and strips personal data when packaged', () => {
        const options = errorReportingOptions(true, '1.2.3');
        expect(options).toMatchObject({ release: '1.2.3', environment: 'prod' });
        const event = options?.beforeSend?.(
            { type: undefined, user: { ip_address: '1.1.1.1' }, request: { url: 'x' }, server_name: 'mac' },
            {},
        );
        expect(event).toEqual({ type: undefined });
    });
});
