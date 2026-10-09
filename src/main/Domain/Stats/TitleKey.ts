const SUFFIX = [/\s*\([^()]*\)$/u, /\s*\[[^[\]]*\]$/u, /\s+-\s+[^-]+$/u];

const WORD = /[\p{L}\p{N}]/u;

export const TitleKey = {
    key(title: string): string {
        return title
            .normalize('NFKC')
            .toLocaleLowerCase('fr')
            .normalize('NFD')
            .replace(/\p{M}/gu, '')
            .normalize('NFC')
            .replace(/[‘’ʼ`´]/gu, "'")
            .replace(/[“”«»]/gu, '"')
            .replace(/[‐‑‒–—―−]/gu, '-')
            .replace(/&/gu, ' and ')
            .replace(/[\s\u00a0\u202f]+/gu, ' ')
            .trim();
    },

    looseKey(title: string): string {
        const key = TitleKey.key(title);
        for (const suffix of SUFFIX) {
            if (suffix.test(key)) {
                const loose = key.replace(suffix, '').trim();
                return loose === '' ? key : loose;
            }
        }
        return key;
    },

    names(text: string, title: string): boolean {
        const haystack = TitleKey.key(text);
        const needle = TitleKey.key(title);
        if (needle === '') {
            return false;
        }
        let from = haystack.indexOf(needle);
        while (from !== -1) {
            const before = haystack[from - 1] ?? ' ';
            const after = haystack[from + needle.length] ?? ' ';
            if (!WORD.test(before) && !WORD.test(after)) {
                return true;
            }
            from = haystack.indexOf(needle, from + 1);
        }
        return false;
    },
};
