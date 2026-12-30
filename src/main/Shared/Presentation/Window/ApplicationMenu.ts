import { Menu, type MenuItemConstructorOptions } from 'electron';
import type { AppEvent, MenuCommand, NavigationTarget } from '../../../../contract/events';
import type { Language } from '../../../Preferences/Domain/Language';
import type { MenuControl } from '../Native/MenuControl';
import { messagesFor } from './i18n/messages';

export interface MenuActions {
    send(event: AppEvent): void;
    openDataFolder(): void;
    showLogFile(): void;
}

export const LINK_FILES_ITEM = 'link-files';

export class ApplicationMenu implements MenuControl {
    private linkFiles = false;

    constructor(
        private readonly actions: MenuActions,
        private readonly development: boolean,
    ) {}

    rebuild(language: Language): void {
        Menu.setApplicationMenu(Menu.buildFromTemplate(this.template(language)));
    }

    enableLinkFiles(enabled: boolean): void {
        this.linkFiles = enabled;
        const item = Menu.getApplicationMenu()?.getMenuItemById(LINK_FILES_ITEM);
        if (item) {
            item.enabled = enabled;
        }
    }

    template(language: Language): MenuItemConstructorOptions[] {
        const labels = messagesFor(language).menu;
        const navigate = (label: string, to: NavigationTarget, accelerator?: string): MenuItemConstructorOptions => ({
            label,
            ...(accelerator === undefined ? {} : { accelerator }),
            click: () => {
                this.actions.send({ type: 'navigate', to });
            },
        });
        const command = (label: string, name: MenuCommand, accelerator?: string, enabled = true): MenuItemConstructorOptions => ({
            label,
            enabled,
            ...(name === LINK_FILES_ITEM ? { id: LINK_FILES_ITEM } : {}),
            ...(accelerator === undefined ? {} : { accelerator }),
            click: () => {
                this.actions.send({ type: 'command', name });
            },
        });
        const development: MenuItemConstructorOptions[] = this.development
            ? [
                  { role: 'reload', label: labels.view.reload },
                  { role: 'toggleDevTools', label: labels.view.developerTools },
                  { type: 'separator' },
              ]
            : [];
        return [
            {
                label: 'Injust Release',
                submenu: [
                    { role: 'about', label: labels.app.about },
                    { type: 'separator' },
                    navigate(labels.app.settings, '/settings', 'CmdOrCtrl+,'),
                    { type: 'separator' },
                    { role: 'services', label: labels.app.services },
                    { type: 'separator' },
                    { role: 'hide', label: labels.app.hide },
                    { role: 'hideOthers', label: labels.app.hideOthers },
                    { role: 'unhide', label: labels.app.showAll },
                    { type: 'separator' },
                    { role: 'quit', label: labels.app.quit },
                ],
            },
            {
                label: labels.file.title,
                submenu: [
                    command(labels.file.addSong, 'new-song', 'CmdOrCtrl+N'),
                    command(labels.file.newRelease, 'new-release', 'Shift+CmdOrCtrl+N'),
                    command(labels.file.importSongFolders, 'import-song-folders', 'Shift+CmdOrCtrl+I'),
                    command(labels.file.linkFiles, 'link-files', 'CmdOrCtrl+L', this.linkFiles),
                    command(labels.file.importStats, 'import-stats-files'),
                    { type: 'separator' },
                    command(labels.file.backUpNow, 'back-up-now', 'Shift+CmdOrCtrl+B'),
                    command(labels.file.exportData, 'export-data'),
                    command(labels.file.restoreFromExport, 'restore-from-export'),
                    { type: 'separator' },
                    { role: 'close', label: labels.file.closeWindow },
                ],
            },
            {
                label: labels.edit.title,
                submenu: [
                    { role: 'undo', label: labels.edit.undo },
                    { role: 'redo', label: labels.edit.redo },
                    { type: 'separator' },
                    { role: 'cut', label: labels.edit.cut },
                    { role: 'copy', label: labels.edit.copy },
                    { role: 'paste', label: labels.edit.paste },
                    { role: 'selectAll', label: labels.edit.selectAll },
                    { type: 'separator' },
                    command(labels.edit.find, 'find', 'CmdOrCtrl+F'),
                ],
            },
            {
                label: labels.view.title,
                submenu: [
                    navigate(labels.view.next, '/next', 'CmdOrCtrl+1'),
                    navigate(labels.view.releases, '/releases', 'CmdOrCtrl+2'),
                    navigate(labels.view.songs, '/songs', 'CmdOrCtrl+3'),
                    navigate(labels.view.publishing, '/publishing', 'CmdOrCtrl+4'),
                    navigate(labels.view.library, '/library', 'CmdOrCtrl+5'),
                    { type: 'separator' },
                    ...development,
                    { role: 'resetZoom', label: labels.view.actualSize },
                    { role: 'zoomIn', label: labels.view.zoomIn },
                    { role: 'zoomOut', label: labels.view.zoomOut },
                    { type: 'separator' },
                    { role: 'togglefullscreen', label: labels.view.fullScreen },
                ],
            },
            {
                label: labels.window.title,
                role: 'windowMenu',
                submenu: [
                    { role: 'minimize', label: labels.window.minimize },
                    { role: 'zoom', label: labels.window.zoom },
                    { type: 'separator' },
                    { role: 'front', label: labels.window.front },
                ],
            },
            {
                label: labels.help.title,
                role: 'help',
                submenu: [
                    command(labels.help.shortcuts, 'show-shortcuts', 'CmdOrCtrl+/'),
                    navigate(labels.help.credits, '/credits'),
                    { type: 'separator' },
                    {
                        label: labels.help.openDataFolder,
                        click: () => {
                            this.actions.openDataFolder();
                        },
                    },
                    {
                        label: labels.help.showLogFile,
                        click: () => {
                            this.actions.showLogFile();
                        },
                    },
                ],
            },
        ];
    }
}
