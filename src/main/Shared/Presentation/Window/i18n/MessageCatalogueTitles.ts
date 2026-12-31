import enPostKinds from '../../../../../contract/catalogues/en/postKinds.json';
import enStages from '../../../../../contract/catalogues/en/stages.json';
import enSteps from '../../../../../contract/catalogues/en/steps.json';
import frPostKinds from '../../../../../contract/catalogues/fr/postKinds.json';
import frStages from '../../../../../contract/catalogues/fr/stages.json';
import frSteps from '../../../../../contract/catalogues/fr/steps.json';
import type { CatalogueTitles, TaskText } from '../../../../Tasks/Application/CatalogueTitles';
import type { StepKey } from '../../../../Planning/Domain/Template/StepKey';
import type { Language } from '../../../../Preferences/Domain/Language';
import type { Platform } from '../../../../Preferences/Domain/Platform';
import type { PostKind } from '../../../../Publishing/Domain/PostKind';
import type { Day } from '../../../Domain/Day';
import type { StageKey } from '../../../../Studio/Domain/StageKey';
import { messagesFor } from './messages';

interface Catalogue {
    readonly steps: Readonly<Record<string, { title: string } | undefined>>;
    readonly stages: Readonly<Record<string, { title: string } | undefined>>;
    readonly postKinds: Readonly<Record<string, { name: string; how: string; plural: string } | undefined>>;
}

const CATALOGUES: Readonly<Record<Language, Catalogue>> = {
    en: { steps: enSteps, stages: enStages, postKinds: enPostKinds },
    fr: { steps: frSteps, stages: frStages, postKinds: frPostKinds },
};

const LOCALES: Readonly<Record<Language, string>> = { en: 'en-GB', fr: 'fr-FR' };

type Tree = Readonly<{ [key: string]: string | Tree }>;

function lookup(tree: Tree, path: string): string {
    let node: string | Tree | undefined = tree;
    for (const part of path.split('.')) {
        node = typeof node === 'object' ? node[part] : undefined;
    }
    if (typeof node !== 'string') {
        throw new RangeError(`No message ${path}`);
    }
    return node;
}

export function interpolate(message: string, params: Readonly<Record<string, string | number>>): string {
    return message.replace(/\{(\w+)\}/gu, (whole, name: string) => {
        const value = params[name];
        return value === undefined ? whole : String(value);
    });
}

export class MessageCatalogueTitles implements CatalogueTitles {
    step(language: Language, key: StepKey): string {
        return CATALOGUES[language].steps[key]?.title ?? key;
    }

    stage(language: Language, key: StageKey): string {
        return CATALOGUES[language].stages[key]?.title ?? key;
    }

    postKind(language: Language, kind: PostKind): { readonly name: string; readonly how: string; readonly plural: string } {
        return CATALOGUES[language].postKinds[kind] ?? { name: kind, how: '', plural: kind };
    }

    platform(language: Language, platform: Platform): string {
        return messagesFor(language).tasks.platform[platform];
    }

    day(language: Language, day: Day): string {
        const date = new Date(`${day.toString()}T00:00:00Z`);
        return new Intl.DateTimeFormat(LOCALES[language], { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
            .format(date)
            .replace(/,/gu, '');
    }

    list(language: Language, items: readonly string[]): string {
        return new Intl.ListFormat(LOCALES[language], { style: 'long', type: 'conjunction' }).format(items);
    }

    text(language: Language, key: TaskText, params: Readonly<Record<string, string | number>> = {}): string {
        return interpolate(lookup(messagesFor(language).tasks, key), params);
    }
}
