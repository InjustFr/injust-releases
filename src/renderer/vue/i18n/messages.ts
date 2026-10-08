export interface MessageTree {
    [key: string]: string | MessageTree;
}
export type Messages = Record<string, Record<string, MessageTree>>;

const NAMESPACE_FILE = /^\.\/([a-z]{2})\/([a-zA-Z]+)\.json$/;

export function collectMessages(files: Readonly<Record<string, MessageTree>>): Messages {
    const messages: Messages = {};
    for (const [path, content] of Object.entries(files)) {
        const match = NAMESPACE_FILE.exec(path);
        if (match === null) {
            continue;
        }
        const [, language = '', namespace = ''] = match;
        messages[language] = { ...messages[language], [namespace]: content };
    }
    return messages;
}

export function twoFormsCountingZeroAsOne(choice: number, choicesLength: number): number {
    if (choicesLength === 3) {
        return Math.min(choice, 2);
    }
    return choice <= 1 ? 0 : 1;
}
