const WORDS: readonly string[] = [
    'fuck',
    'fucked',
    'fucking',
    'shit',
    'bitch',
    'cunt',
    'motherfucker',
    'asshole',
    'dick',
    'pussy',
    'putain',
    'merde',
    'connard',
    'connasse',
    'salope',
    'encule',
    'bite',
    'couille',
    'nique',
];

const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('und');

export const ExplicitWords = {
    words(): readonly string[] {
        return WORDS;
    },

    find(title: string): string | null {
        for (const word of title.split(/[^\p{L}]+/u)) {
            if (word !== '' && WORDS.includes(fold(word))) {
                return word;
            }
        }
        return null;
    },
};
