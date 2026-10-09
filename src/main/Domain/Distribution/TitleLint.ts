import { SheetFields, type SheetCheck } from './SheetField';

const FEAT = /(?:^|[^\p{L}])(?:feat|ft|featuring)(?:\.|(?=[^\p{L}])|$)/iu;
const VERSION_WORDS =
    'radio edit|remix|live|acoustic|instrumental|remaster(?:ed)?|edit|version|mix|acoustique|instrumentale|remasteris[ée]e?|en public';
const VERSION_TAIL = new RegExp(
    `(?:\\(([^()]*(?<!\\p{L})(?:${VERSION_WORDS})(?!\\p{L})[^()]*)\\)|\\[([^[\\]]*(?<!\\p{L})(?:${VERSION_WORDS})(?!\\p{L})[^[\\]]*)\\]|\\s-\\s(.*(?<!\\p{L})(?:${VERSION_WORDS})(?!\\p{L}).*))\\s*$`,
    'iu',
);
const YEAR = /[([]\s*(?:19|20)\d{2}\s*[)\]]/u;
const BY = /\sby\s|\s-\s*(?:single|ep)\s*$/iu;

export const TitleLint = {
    checks(title: string): SheetCheck[] {
        const checks: SheetCheck[] = [];
        if (FEAT.test(title)) {
            checks.push(SheetFields.check('title.feat'));
        }
        const version = VERSION_TAIL.exec(title);
        if (version !== null) {
            checks.push(SheetFields.check('title.version', { version: (version[1] ?? version[2] ?? version[3] ?? '').trim() }));
        }
        if (YEAR.test(title)) {
            checks.push(SheetFields.check('title.year'));
        }
        if (BY.test(title)) {
            checks.push(SheetFields.check('title.by'));
        }
        return checks;
    },
};
