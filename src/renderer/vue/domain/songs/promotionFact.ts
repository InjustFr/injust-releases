import type { DayString, PostKind, PromotedSongView } from '../../../../contract/views';

export type PromotionLine =
    | { key: 'song.promotion.active'; day: DayString }
    | { key: 'song.promotion.until'; day: DayString }
    | { key: 'song.promotion.nextPost'; day: DayString; kind: PostKind | null; title: string | null }
    | { key: 'song.promotion.waitingOwn'; day: DayString }
    | { key: 'song.promotion.waitingCampaign'; day: DayString; release: string }
    | { key: 'song.promotion.waitingManual'; day: DayString }
    | { key: 'song.promotion.stopped'; day: DayString }
    | { key: 'song.promotion.backOn'; day: DayString; release: string }
    | { key: 'song.promotion.recentOut'; day: DayString }
    | { key: 'song.promotion.none' };

export type PromotionAction = 'menu' | 'promote-now' | 'promote-again' | 'promote';

export interface PromotionFact {
    lines: PromotionLine[];
    action: PromotionAction;
    disabled: boolean;
}

const sameName = (a: string, b: string): boolean => a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0;

export function promotionFact(promotion: PromotedSongView, shelved: boolean): PromotionFact {
    switch (promotion.state) {
        case 'active': {
            const lines: PromotionLine[] = [];
            if (promotion.since !== null) {
                lines.push({ key: 'song.promotion.active', day: promotion.since });
            }
            if (promotion.stopsOn !== null) {
                lines.push({ key: 'song.promotion.until', day: promotion.stopsOn });
            }
            const next = promotion.nextPost;
            if (next !== null) {
                lines.push({ key: 'song.promotion.nextPost', day: next.day, kind: next.kind, title: next.title });
            }
            return { lines, action: 'menu', disabled: false };
        }
        case 'waiting': {
            const day = promotion.joinsOn;
            const release = promotion.joinsWith;
            const lines: PromotionLine[] =
                day === null
                    ? []
                    : release === null
                      ? [{ key: 'song.promotion.waitingManual', day }]
                      : release.type === 'single' && sameName(release.title, promotion.song.title)
                        ? [{ key: 'song.promotion.waitingOwn', day }]
                        : [{ key: 'song.promotion.waitingCampaign', day, release: release.title }];
            return { lines, action: 'promote-now', disabled: false };
        }
        case 'stopped': {
            const lines: PromotionLine[] = [];
            if (promotion.stoppedOn !== null) {
                lines.push({ key: 'song.promotion.stopped', day: promotion.stoppedOn });
            }
            if (promotion.backOn !== null && promotion.backWith !== null) {
                lines.push({ key: 'song.promotion.backOn', day: promotion.backOn, release: promotion.backWith.title });
            }
            return { lines, action: 'promote-again', disabled: shelved };
        }
        case 'none':
            return promotion.outSince === null || shelved
                ? { lines: [{ key: 'song.promotion.none' }], action: 'promote', disabled: shelved }
                : { lines: [{ key: 'song.promotion.recentOut', day: promotion.outSince }], action: 'promote-now', disabled: false };
    }
}
