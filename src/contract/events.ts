export type NavigationTarget = '/next' | '/releases' | '/songs' | '/publishing' | '/library' | '/settings' | '/credits';

export type MenuCommand =
    | 'new-song'
    | 'new-release'
    | 'import-song-folders'
    | 'import-stats-files'
    | 'link-files'
    | 'back-up-now'
    | 'export-data'
    | 'restore-from-export'
    | 'find'
    | 'show-shortcuts';

export type AppEvent =
    | { type: 'focus' }
    | { type: 'navigate'; to: NavigationTarget }
    | { type: 'command'; name: MenuCommand }
    | { type: 'backup-finished'; at: string; error: string | null }
    | { type: 'tasks-applied'; count: number }
    | { type: 'stats-changed' };
