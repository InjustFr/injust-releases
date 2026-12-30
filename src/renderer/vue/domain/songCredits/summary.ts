import type { SongCreditsView } from '../../../../contract/views';
import { CREDIT_ROLE_ORDER as ROLE_ORDER } from './roles';

export interface CreditWords {
    t: (key: string, params?: Record<string, unknown>) => string;
    list: (names: readonly string[]) => string;
    share: (bp: number) => string;
}

function grouped<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, T[]> {
    const groups = new Map<string, T[]>();
    for (const item of items) {
        groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
    }
    return groups;
}

export function creditSummary(view: SongCreditsView, words: CreditWords): string[] {
    const lines: string[] = [];
    const writerName = (writer: SongCreditsView['writers'][number]): string =>
        writer.shareBp === null
            ? writer.contributor.creditedName
            : words.t('songCredits.summary.share', { name: writer.contributor.creditedName, share: words.share(writer.shareBp) });
    const writerGroups: { key: string; test: (writer: SongCreditsView['writers'][number]) => boolean }[] = [
        { key: 'songCredits.summary.both', test: (writer) => writer.lyrics && writer.music },
        { key: 'songCredits.summary.lyrics', test: (writer) => writer.lyrics && !writer.music },
        { key: 'songCredits.summary.music', test: (writer) => !writer.lyrics && writer.music },
    ];
    for (const group of writerGroups) {
        const names = view.writers.filter(group.test).map(writerName);
        if (names.length > 0) {
            lines.push(words.t(group.key, { names: words.list(names) }));
        }
    }
    for (const role of ROLE_ORDER) {
        const credits = view.credits.filter((credit) => credit.role === role);
        if (credits.length === 0) {
            continue;
        }
        const people = [...grouped(credits, (credit) => credit.contributor.id).values()].map((list) => {
            const name = list[0]?.contributor.creditedName ?? '';
            const instruments = list.flatMap((credit) => (credit.instrument === null ? [] : [credit.instrument]));
            return instruments.length === 0
                ? name
                : words.t('songCredits.summary.performer', { name, instruments: words.list(instruments) });
        });
        const label = people.length === 1 ? `songCredits.role.${role}` : `songCredits.plural.${role}`;
        lines.push(words.t('songCredits.summary.role', { role: words.t(label), names: words.list(people) }));
    }
    return lines.length === 0 ? [words.t('songCredits.summary.none')] : lines;
}
