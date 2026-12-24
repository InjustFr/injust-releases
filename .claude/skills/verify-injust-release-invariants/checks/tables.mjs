const NOT_DATA = ['schema_migrations', 'task_sharing', 'mossydew_links'];

export function everyTable(database) {
    const names = database
        .all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
        .map(({ name }) => name)
        .filter((name) => !NOT_DATA.includes(name));
    return Object.fromEntries(
        names.map((name) => [
            name,
            database
                .all(`SELECT * FROM ${name}`)
                .map((row) => ({ ...row }))
                .sort((left, right) => (JSON.stringify(left) < JSON.stringify(right) ? -1 : 1)),
        ]),
    );
}
