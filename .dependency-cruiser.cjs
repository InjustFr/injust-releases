const main = (layer) => `^src/main/${layer}/`;
const ELECTRON = ['^electron$', '(^|/)node_modules/electron/'];

module.exports = {
    forbidden: [
        {
            name: 'domain-is-pure',
            severity: 'error',
            from: { path: main('Domain') },
            to: { pathNot: [main('Domain'), '(^|/)node_modules/ulid/'] },
        },
        {
            name: 'publishing-is-downstream',
            severity: 'error',
            from: { path: main('Domain/(Catalog|Studio|Planning|Library|Preferences|Data|Shared)') },
            to: { path: main('Domain/Publishing') },
        },
        {
            name: 'stats-is-downstream',
            severity: 'error',
            from: { path: main('Domain'), pathNot: main('Domain/Stats') },
            to: { path: main('Domain/Stats') },
        },
        {
            name: 'distribution-is-downstream',
            severity: 'error',
            from: { path: main('Domain'), pathNot: main('Domain/Distribution') },
            to: { path: main('Domain/Distribution') },
        },
        {
            name: 'credits-is-downstream',
            severity: 'error',
            from: { path: main('Domain/(Catalog|Studio|Planning|Library|Preferences|Publishing|Data|Shared|Stats)') },
            to: { path: main('Domain/Credits') },
        },
        {
            name: 'tasks-is-downstream',
            severity: 'error',
            from: { path: main('(Domain|Application)/(Catalog|Studio|Planning|Library|Preferences|Data|Shared|Publishing)') },
            to: { path: main('(Domain|Application)/Tasks') },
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
        { name: 'kernel-without-electron', severity: 'error', from: { path: '^src/main/Kernel\\.ts$' }, to: { path: ELECTRON } },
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
            from: { path: main('Presentation'), pathNot: '^src/main/Presentation/(Native/Electron[A-Za-z]*\\.ts$|Window/|Protocol/)' },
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
