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

    it('keeps no breadcrumb that carries a sign-in code, state or secret', () => {
        const options = errorReportingOptions(true, '1.2.3');
        const kept = (data: Record<string, string>) => options?.beforeBreadcrumb?.({ category: 'http', data }, {});
        for (const url of [
            'http://127.0.0.1:5000/oauth-callback',
            'https://x.invalid/auth?state=abc',
            'https://x.invalid/?a=1&code=abc',
            'https://x.invalid/?client_key=abc',
        ]) {
            expect(kept({ url })).toBeNull();
        }
        expect(kept({ 'http.query': '?code=abc' })).toBeNull();
        expect(kept({ url: 'https://x.invalid/youtube/v3/videos' })).not.toBeNull();
    });
});
