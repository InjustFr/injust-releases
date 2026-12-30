import type { DayString, ReleaseRefView, ReleaseType } from '../../../../contract/views';
import { daysBetween } from '../dates/days';
import { countdownOf } from './countdown';

export interface LedeSource {
    type: ReleaseType;
    trackCount: number;
    parent: ReleaseRefView | null;
    daysToGo: number | null;
    releaseOn: DayString | null;
    lateCount: number;
}

export type LedeClause =
    | { key: 'release.lede.collection'; type: ReleaseType; count: number }
    | { key: 'release.lede.collectionAlone'; type: ReleaseType; count: number }
    | { key: 'release.lede.singleOfAlone'; parent: string }
    | { key: 'release.lede.singleOf'; parent: string }
    | { key: 'release.lede.single' }
    | { key: 'release.lede.noDate' }
    | { key: 'release.lede.outOn'; day: DayString; count: number }
    | { key: 'release.lede.beforeParent'; day: DayString; weeks: number; parentType: ReleaseType }
    | { key: 'release.lede.tomorrow'; day: DayString }
    | { key: 'release.lede.today' }
    | { key: 'release.lede.outFor'; day: DayString; count: number }
    | { key: 'release.lede.outSince'; day: DayString }
    | { key: 'release.lede.late'; count: number };

const WEEK = 7;

function typeClause(release: LedeSource): LedeClause {
    if (release.type !== 'single') {
        return { key: 'release.lede.collection', type: release.type, count: release.trackCount };
    }
    return release.parent === null ? { key: 'release.lede.single' } : { key: 'release.lede.singleOf', parent: release.parent.title };
}

function aloneClause(release: LedeSource): LedeClause[] {
    if (release.type !== 'single') {
        return [{ key: 'release.lede.collectionAlone', type: release.type, count: release.trackCount }];
    }
    return release.parent === null ? [] : [{ key: 'release.lede.singleOfAlone', parent: release.parent.title }];
}

function weeksBeforeParent(release: LedeSource): number | null {
    const parentDay = release.parent?.releaseOn ?? null;
    if (release.type !== 'single' || release.releaseOn === null || parentDay === null) {
        return null;
    }
    const gap = daysBetween(release.releaseOn, parentDay);
    return gap > 0 && gap % WEEK === 0 ? gap / WEEK : null;
}

function dateClause(release: LedeSource): LedeClause | null {
    const countdown = countdownOf(release);
    const day = release.releaseOn;
    switch (countdown.kind) {
        case 'none':
            return null;
        case 'in': {
            const weeks = weeksBeforeParent(release);
            if (weeks !== null && day !== null && release.parent !== null) {
                return { key: 'release.lede.beforeParent', day, weeks, parentType: release.parent.type };
            }
            return day === null ? null : { key: 'release.lede.outOn', day, count: countdown.days };
        }
        case 'tomorrow':
            return day === null ? null : { key: 'release.lede.tomorrow', day };
        case 'today':
            return { key: 'release.lede.today' };
        case 'outFor':
            return day === null ? null : { key: 'release.lede.outFor', day, count: countdown.days };
        case 'outSince':
            return { key: 'release.lede.outSince', day: countdown.day };
    }
}

export function releaseLede(release: LedeSource): LedeClause[] {
    const date = dateClause(release);
    const clauses: LedeClause[] = date === null ? [...aloneClause(release), { key: 'release.lede.noDate' }] : [typeClause(release), date];
    if (release.lateCount > 0) {
        clauses.push({ key: 'release.lede.late', count: release.lateCount });
    }
    return clauses;
}
