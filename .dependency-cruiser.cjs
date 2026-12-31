const main = (layer) => `^src/main/[^/]+/${layer}/`;
const inContexts = (contexts, layer) => `^src/main/(${contexts.join('|')})/${layer}/`;
const ELECTRON = ['^electron$', '(^|/)node_modules/electron/'];
const LINKS = {
    Shared: { Domain: [], Application: [] },
    Preferences: { Domain: [], Application: [] },
    Credits: { Domain: [], Application: [] },
    Library: { Domain: [], Application: ['Preferences'] },
    Studio: { Domain: ['Library'], Application: ['Credits', 'Library'] },
    Catalog: { Domain: ['Library'], Application: ['Library', 'Preferences', 'Studio'] },
    Planning: { Domain: ['Catalog', 'Studio'], Application: ['Catalog', 'Library', 'Studio'] },
    Publishing: {
        Domain: ['Catalog', 'Library', 'Planning', 'Preferences', 'Studio'],
        Application: ['Catalog', 'Credits', 'Library', 'Planning', 'Preferences', 'Studio'],
    },
    Stats: { Domain: [], Application: ['Catalog', 'Planning', 'Publishing'] },
    Data: { Domain: [], Application: ['Library', 'Preferences'] },
    Distribution: {
        Domain: ['Catalog', 'Credits', 'Library', 'Planning', 'Preferences', 'Studio'],
        Application: ['Catalog', 'Data', 'Library', 'Preferences', 'Publishing', 'Studio'],
    },
    Overview: {
        Domain: [],
        Application: ['Catalog', 'Credits', 'Data', 'Distribution', 'Library', 'Planning', 'Preferences', 'Publishing', 'Stats', 'Studio'],
    },
    Tasks: { Domain: ['Publishing'], Application: ['Catalog', 'Data', 'Overview', 'Planning', 'Preferences', 'Publishing', 'Studio'] },
};
const WRONG_LINKS = {
    '#35': [
        'Catalog/Application -> Overview/Application',
        'Catalog/Application -> Publishing/Application',
        'Planning/Application -> Overview/Application',
    ],
    '#36': [
        'Studio/Application -> Overview/Application',
        'Data/Application -> Overview/Application',
        'Preferences/Application -> Overview/Application',
    ],
    '#37': [
        'Library/Application -> Studio/Domain',
        'Library/Application -> Catalog/Domain',
        'Library/Application -> Catalog/Application',
        'Library/Application -> Planning/Domain',
        'Library/Application -> Publishing/Domain',
    ],
};
const wrongTargets = (source) =>
    Object.values(WRONG_LINKS)
        .flat()
        .map((link) => link.split(' -> '))
        .filter(([from]) => from === source)
        .map(([, to]) => `^src/main/${to}/`);
const contextRules = Object.entries(LINKS).flatMap(([context, links]) =>
    Object.entries(links).map(([layer, allowed]) => {
        const used = layer === 'Domain' ? 'Domain' : '(Domain|Application)';
        return {
            name: `${context.toLowerCase()}-${layer.toLowerCase()}-links`,
            severity: 'error',
            from: { path: `^src/main/${context}/${layer}/` },
            to: {
                path: main(used),
                pathNot: [inContexts([context, 'Shared', ...allowed], used), ...wrongTargets(`${context}/${layer}`)],
            },
        };
    }),
);

module.exports = {
    forbidden: [
        {
            name: 'domain-is-pure',
            severity: 'error',
            from: { path: main('Domain') },
            to: { pathNot: [main('Domain'), '(^|/)node_modules/ulid/'] },
        },
        ...contextRules,
        {
            name: 'context-missing-from-the-table',
            severity: 'error',
            from: { path: '^src/main/([^/]+)/(Domain|Application)/', pathNot: inContexts(Object.keys(LINKS), '(Domain|Application)') },
            to: { path: main('(Domain|Application)'), pathNot: ['^src/main/$1/', '^src/main/Shared/'] },
        },
        {
            name: 'application-depends-on-domain-and-contract',
            severity: 'error',
            from: { path: main('Application') },
            to: { pathNot: [main('Domain'), main('Application'), '^src/contract/'] },
        },
        {
            name: 'infrastructure-not-presentation',
            severity: 'error',
            from: { path: main('Infrastructure') },
            to: { path: main('Presentation') },
        },
        { name: 'kernel-without-electron', severity: 'error', from: { path: '^src/main/(Kernel\\.ts$|Wiring/)' }, to: { path: ELECTRON } },
        {
            name: 'wiring-only-from-kernel',
            severity: 'error',
            from: { path: '^src/main/', pathNot: '^src/main/(Kernel\\.ts$|Wiring/)' },
            to: { path: '^src/main/Wiring/' },
        },
        {
            name: 'presentation-not-infrastructure',
            severity: 'error',
            from: { path: main('Presentation') },
            to: { path: main('Infrastructure') },
        },
        {
            name: 'electron-only-in-presentation',
            severity: 'error',
            from: { path: main('(Domain|Application|Infrastructure)') },
            to: { path: ELECTRON },
        },
        {
            name: 'electron-runtime-only-in-native-window-protocol',
            severity: 'error',
            from: {
                path: main('Presentation'),
                pathNot: '^src/main/Shared/Presentation/(Native/Electron[A-Za-z]*\\.ts$|Window/|Protocol/)',
            },
            to: { path: ELECTRON, dependencyTypesNot: ['type-only'] },
        },
        {
            name: 'presentation-node-core-limited',
            severity: 'error',
            from: { path: main('Presentation') },
            to: { dependencyTypes: ['core'], pathNot: '^(node:)?(path|url)$' },
        },
        { name: 'contract-stands-alone', severity: 'error', from: { path: '^src/contract/' }, to: { pathNot: '^src/contract/' } },
        { name: 'preload-is-thin', severity: 'error', from: { path: '^src/preload/' }, to: { pathNot: [...ELECTRON, '^src/contract/'] } },
        {
            name: 'renderer-is-a-browser',
            severity: 'error',
            from: { path: '^src/renderer/' },
            to: { path: ['^src/main/', '^src/preload/', ...ELECTRON] },
        },
        { name: 'renderer-no-node-core', severity: 'error', from: { path: '^src/renderer/' }, to: { dependencyTypes: ['core'] } },
        {
            name: 'renderer-contract-types-only',
            severity: 'error',
            from: { path: '^src/renderer/' },
            to: { path: '^src/contract/', dependencyTypesNot: ['type-only'] },
        },
        { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
        { name: 'not-to-unresolvable', severity: 'error', from: {}, to: { couldNotResolve: true } },
    ],
    options: {
        doNotFollow: { path: 'node_modules' },
        tsPreCompilationDeps: true,
        tsConfig: { fileName: 'tsconfig.node.json' },
        enhancedResolveOptions: { extensions: ['.ts', '.vue', '.js', '.json'] },
    },
};
