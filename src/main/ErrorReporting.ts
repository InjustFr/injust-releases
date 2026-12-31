import type { ElectronMainOptions } from '@sentry/electron/main';

const DSN = 'https://d6416075be044f68aafa501c1f0f046f@glitchtip.duprat.cloud/6';

export function errorReportingOptions(packaged: boolean, release: string): ElectronMainOptions | null {
    if (!packaged) {
        return null;
    }
    return {
        dsn: DSN,
        release,
        environment: 'prod',
        beforeBreadcrumb: (breadcrumb) => (JSON.stringify(breadcrumb).includes('access_token') ? null : breadcrumb),
        beforeSend: (event) => {
            delete event.user;
            delete event.request;
            delete event.server_name;
            return event;
        },
    };
}
