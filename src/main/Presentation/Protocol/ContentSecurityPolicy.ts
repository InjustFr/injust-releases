export const DEV_SERVER_ORIGINS = ['http://localhost:5173', 'ws://localhost:5173'] as const;

interface PolicyOptions {
    devServer: boolean;
    frameAncestors: boolean;
}

function policy(options: PolicyOptions): string {
    const dev = options.devServer ? ` ${DEV_SERVER_ORIGINS.join(' ')}` : '';
    const directives = [
        "default-src 'none'",
        `script-src 'self'${dev}`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' injust-media: data:",
        'media-src injust-media:',
        "font-src 'self'",
        `connect-src 'self' injust-media:${dev}`,
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
    ];
    if (options.frameAncestors) {
        directives.push("frame-ancestors 'none'");
    }
    return directives.join('; ');
}

export function productionCsp(): string {
    return policy({ devServer: false, frameAncestors: false });
}

export function productionCspHeader(): string {
    return policy({ devServer: false, frameAncestors: true });
}

export function devCsp(): string {
    return policy({ devServer: true, frameAncestors: false });
}
