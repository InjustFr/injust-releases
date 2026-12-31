import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import vue from '@vitejs/plugin-vue';
import { devCsp, productionCsp } from './src/main/Shared/Presentation/Protocol/ContentSecurityPolicy';

export default defineConfig({
    main: { build: { rollupOptions: { input: { index: resolve('src/main/index.ts') } } } },
    preload: {
        build: {
            rollupOptions: { input: { index: resolve('src/preload/index.ts') }, output: { format: 'cjs', entryFileNames: '[name].cjs' } },
        },
    },
    renderer: {
        root: 'src/renderer',
        plugins: [
            vue(),
            { name: 'injust-csp', transformIndexHtml: (html, ctx) => html.replace('%CSP%', ctx.server ? devCsp() : productionCsp()) },
        ],
        build: { rollupOptions: { input: { index: resolve('src/renderer/index.html') } } },
    },
});
