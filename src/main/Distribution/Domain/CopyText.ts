import type { Day } from '../../Shared/Domain/Day';
import type { Iswc } from '../../Studio/Domain/Iswc';
import type { SongLanguage } from '../../Studio/Domain/SongLanguage';
import { ShareBp } from '../../Credits/Domain/ShareBp';

export const CopyTarget = { DistroKid: 'distrokid', Sacem: 'sacem' } as const;
export type CopyTarget = (typeof CopyTarget)[keyof typeof CopyTarget];

const BOOLEANS: Readonly<Record<CopyTarget, readonly [string, string]>> = {
    distrokid: ['Yes', 'No'],
    sacem: ['Oui', 'Non'],
};

export const CopyText = {
    day(day: Day): string {
        return day.toString();
    },

    duration(seconds: number): string {
        const whole = Math.max(0, Math.round(seconds));
        return `${String(Math.floor(whole / 60))}:${String(whole % 60).padStart(2, '0')}`;
    },

    boolean(value: boolean, target: CopyTarget): string {
        const [yes, no] = BOOLEANS[target];
        return value ? yes : no;
    },

    language(language: SongLanguage): string {
        return language.englishName();
    },

    share(bp: number): string {
        return ShareBp.decimal(bp);
    },

    iswc(iswc: Iswc): string {
        return iswc.display();
    },

    names(names: readonly string[]): string | null {
        return names.length === 0 ? null : names.join(', ');
    },
};
