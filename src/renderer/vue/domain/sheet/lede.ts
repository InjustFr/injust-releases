import type { SheetCountsView } from '../../../../contract/views';

export type LedeCounts =
    | { key: 'sheet.ledeCounts.both'; fill: number; checks: number }
    | { key: 'sheet.ledeCounts.fillOnly'; fill: number }
    | { key: 'sheet.ledeCounts.checksOnly'; checks: number }
    | { key: 'sheet.ledeCounts.none' };

export function ledeCounts(counts: Pick<SheetCountsView, 'toFill' | 'checks'>): LedeCounts {
    if (counts.toFill > 0) {
        return counts.checks > 0
            ? { key: 'sheet.ledeCounts.both', fill: counts.toFill, checks: counts.checks }
            : { key: 'sheet.ledeCounts.fillOnly', fill: counts.toFill };
    }
    return counts.checks > 0 ? { key: 'sheet.ledeCounts.checksOnly', checks: counts.checks } : { key: 'sheet.ledeCounts.none' };
}

export function ledeText(
    counts: Pick<SheetCountsView, 'toFill' | 'checks'>,
    t: (key: string, params?: Record<string, unknown>, plural?: number) => string,
): string {
    const part = ledeCounts(counts);
    const fill = 'fill' in part ? t('sheet.ledeFill', { n: part.fill }, part.fill) : '';
    const checks = 'checks' in part ? t('sheet.ledeChecks', { n: part.checks }, part.checks) : '';
    return [t('sheet.lede'), t(part.key, { fill, checks }), t('sheet.ledeSafe')].join(' ');
}
