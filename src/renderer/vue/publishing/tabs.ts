export const PUBLISHING_TABS = ['plan', 'footage', 'stats', 'series'] as const;

export type PublishingTab = (typeof PUBLISHING_TABS)[number];

export function publishingTabOf(value: unknown): PublishingTab {
    return typeof value === 'string' && (PUBLISHING_TABS as readonly string[]).includes(value) ? (value as PublishingTab) : 'plan';
}

export function publishingTabAt(code: string): PublishingTab | null {
    const digit = /^Digit(\d)$/.exec(code)?.[1];
    return digit === undefined ? null : (PUBLISHING_TABS[Number(digit) - 1] ?? null);
}
