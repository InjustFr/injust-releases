export interface Versions {
    app: string;
    electron: string;
    chrome: string;
    node: string;
    sqlite: string;
}

export interface AppInfo {
    versions: Versions;
    userDataDir: string;
    home: string;
}
