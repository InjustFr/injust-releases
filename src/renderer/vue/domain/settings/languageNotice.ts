export const LANGUAGE_NOTICE_KEY = 'injust.languageChanged';

export function rememberLanguageChange(storage: Pick<Storage, 'setItem'> | null = safeSessionStorage()): void {
    try {
        storage?.setItem(LANGUAGE_NOTICE_KEY, '1');
    } catch {
        return;
    }
}

export function takeLanguageChange(storage: Pick<Storage, 'getItem' | 'removeItem'> | null = safeSessionStorage()): boolean {
    try {
        const remembered = storage?.getItem(LANGUAGE_NOTICE_KEY) === '1';
        storage?.removeItem(LANGUAGE_NOTICE_KEY);
        return remembered;
    } catch {
        return false;
    }
}

function safeSessionStorage(): Storage | null {
    try {
        return typeof sessionStorage === 'undefined' ? null : sessionStorage;
    } catch {
        return null;
    }
}
