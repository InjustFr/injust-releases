import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

interface FakeElement {
    textContent: string;
    children: FakeElement[];
    replaceChildren: (...children: FakeElement[]) => void;
    append: (...children: FakeElement[]) => void;
    addEventListener: () => void;
}

const element = (): FakeElement => {
    const made: FakeElement = {
        textContent: '',
        children: [],
        replaceChildren: (...children) => {
            made.children = children;
        },
        append: (...children) => {
            made.children.push(...children);
        },
        addEventListener: () => undefined,
    };
    return made;
};

const panelScript = (): string => {
    const html = readFileSync(join(__dirname, '..', '..', '..', 'integrations', 'super-productivity', 'index.html'), 'utf8');
    const match = /<script>([\s\S]*)<\/script>/u.exec(html);
    if (match?.[1] === undefined) {
        throw new Error('No panel script');
    }
    return match[1];
};

const response = {
    copy: { stopped: 'Stopped', projectLabel: 'Project', horizon: 'Horizon', studio: 'Studio', refusedTitle: 'Refused', kept: 'Kept' },
    status: { state: 'stopped', refused: [] },
    projects: [{ id: 'spoofed', title: 'Spoofed' }],
    projectId: 'spoofed',
    settings: { horizonDays: 7, studio: true },
    kept: [],
};

describe('the Super Productivity plugin panel', () => {
    it('takes a response only from the window that hosts it', async () => {
        const elements = new Map<string, FakeElement>();
        let listener: ((event: { source: unknown; data: unknown }) => void) | null = null;
        const sent: { messageId: string }[] = [];
        const parent = { postMessage: (message: { messageId: string }) => sent.push(message) };
        const window = {
            parent,
            addEventListener: (type: string, handler: (event: { source: unknown; data: unknown }) => void) => {
                if (type === 'message') {
                    listener = handler;
                }
            },
        };
        const document = {
            getElementById: (id: string): FakeElement => {
                const found = elements.get(id) ?? element();
                elements.set(id, found);
                return found;
            },
            createElement: element,
        };
        runInContext(panelScript(), createContext({ window, document, Promise, Object, String, Number, Date }));
        const messageId = sent[0]?.messageId;
        expect(messageId).toBe('injust-1');
        const deliver = listener as unknown as (event: { source: unknown; data: unknown }) => void;
        deliver({ source: {}, data: { type: 'PLUGIN_MESSAGE_RESPONSE', messageId, result: response } });
        await Promise.resolve();
        await Promise.resolve();
        expect(elements.get('status')?.textContent ?? '').toBe('');
        deliver({ source: parent, data: { type: 'PLUGIN_MESSAGE_RESPONSE', messageId, result: response } });
        await Promise.resolve();
        await Promise.resolve();
        expect(elements.get('status')?.textContent).toBe('Stopped');
    });
});
