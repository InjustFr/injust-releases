import type { Appearance } from '../../src/main/Preferences/Domain/Appearance';
import type { Language } from '../../src/main/Preferences/Domain/Language';
import type { AppearanceControl } from '../../src/main/Shared/Presentation/Native/AppearanceControl';
import type { RowMenuId } from '../../src/contract/channels';
import type { AppLifecycle } from '../../src/main/Shared/Presentation/Native/AppLifecycle';
import type { ContextMenu, ContextMenuItem } from '../../src/main/Shared/Presentation/Native/ContextMenu';
import type { Dialogs, OpenPurpose, SavePurpose } from '../../src/main/Shared/Presentation/Native/Dialogs';
import type { MenuControl } from '../../src/main/Shared/Presentation/Native/MenuControl';
import type { Native } from '../../src/main/Shared/Presentation/Native/Native';
import type { SecretBox } from '../../src/main/Shared/Presentation/Native/SecretBox';
import { OPENABLE_URL, type Shell } from '../../src/main/Shared/Presentation/Native/Shell';

export class FakeDialogs implements Dialogs {
    readonly opened: OpenPurpose[] = [];
    readonly saved: { purpose: SavePurpose; defaultName: string }[] = [];
    private readonly answers: (string[] | null)[] = [];
    private readonly saveAnswers: (string | null)[] = [];

    answerOpen(paths: string[] | null): void {
        this.answers.push(paths);
    }

    answerSave(path: string | null): void {
        this.saveAnswers.push(path);
    }

    openPaths(purpose: OpenPurpose): Promise<string[] | null> {
        this.opened.push(purpose);
        return Promise.resolve(this.answers.shift() ?? null);
    }

    savePath(purpose: SavePurpose, defaultName: string): Promise<string | null> {
        this.saved.push({ purpose, defaultName });
        return Promise.resolve(this.saveAnswers.shift() ?? null);
    }
}

export class FakeShell implements Shell {
    readonly opened: string[] = [];
    readonly revealed: string[] = [];
    readonly looked: string[] = [];
    readonly urls: string[] = [];
    openError = '';

    open(path: string): Promise<string> {
        this.opened.push(path);
        return Promise.resolve(this.openError);
    }

    reveal(path: string): void {
        this.revealed.push(path);
    }

    quickLook(path: string): void {
        this.looked.push(path);
    }

    openUrl(url: string): Promise<void> {
        if (!OPENABLE_URL.test(url)) {
            return Promise.reject(new RangeError(`Refusing to open ${url}`));
        }
        this.urls.push(url);
        return Promise.resolve();
    }
}

export class FakeLifecycle implements AppLifecycle {
    relaunches = 0;

    relaunch(): void {
        this.relaunches += 1;
    }
}

export class FakeAppearance implements AppearanceControl {
    readonly applied: Appearance[] = [];

    apply(appearance: Appearance): void {
        this.applied.push(appearance);
    }
}

export class FakeMenu implements MenuControl {
    readonly languages: Language[] = [];
    readonly linkFiles: boolean[] = [];

    enableLinkFiles(enabled: boolean): void {
        this.linkFiles.push(enabled);
    }

    rebuild(language: Language): void {
        this.languages.push(language);
    }
}

export class FakeContextMenu implements ContextMenu {
    readonly shown: (readonly ContextMenuItem[])[] = [];
    private readonly answers: (RowMenuId | null)[] = [];

    answer(id: RowMenuId | null): void {
        this.answers.push(id);
    }

    popup(items: readonly ContextMenuItem[]): Promise<RowMenuId | null> {
        this.shown.push(items);
        return Promise.resolve(this.answers.shift() ?? null);
    }
}

export class FakeSecretBox implements SecretBox {
    seal(secret: string): string {
        return `sealed:${Buffer.from(secret).toString('base64')}`;
    }

    open(sealed: string): string | null {
        return sealed.startsWith('sealed:') ? Buffer.from(sealed.slice('sealed:'.length), 'base64').toString() : null;
    }
}

export class FakeNative implements Native {
    readonly dialogs = new FakeDialogs();
    readonly shell = new FakeShell();
    readonly lifecycle = new FakeLifecycle();
    readonly appearance = new FakeAppearance();
    readonly menu = new FakeMenu();
    readonly contextMenu = new FakeContextMenu();
    readonly secrets = new FakeSecretBox();
}
