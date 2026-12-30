import { Title } from '../../Shared/Domain/Title';

export const FOLDER_TITLE_MAX = 120;

const TRACK_NUMBER = /^\d{1,3}\s*[-–—._)]\s*/u;
const MARKS = /\p{M}/gu;
const SEPARATORS = /[^\p{L}\p{N}]+/u;

export const FolderTitle = {
    of(folderName: string): string {
        const collapsed = Title.normalize(folderName, Number.MAX_SAFE_INTEGER);
        const stripped = collapsed.replace(TRACK_NUMBER, '');
        return Title.normalize(stripped === '' ? collapsed : stripped, FOLDER_TITLE_MAX);
    },

    words(text: string): string[] {
        return text
            .normalize('NFD')
            .replace(MARKS, '')
            .toLowerCase()
            .split(SEPARATORS)
            .filter((word) => word !== '');
    },

    key(title: string): string {
        return FolderTitle.words(title).join('');
    },

    startsWith(words: readonly string[], prefix: readonly string[]): boolean {
        return prefix.length > 0 && prefix.length <= words.length && prefix.every((word, index) => words[index] === word);
    },
};
