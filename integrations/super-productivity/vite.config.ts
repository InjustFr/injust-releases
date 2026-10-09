import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
    publicDir: false,
    logLevel: 'warn',
    build: {
        outDir: resolve(import.meta.dirname, '../../out/sp-plugin/build'),
        emptyOutDir: true,
        minify: false,
        target: 'es2022',
        lib: {
            entry: resolve(import.meta.dirname, 'src/adapter.ts'),
            formats: ['iife'],
            name: 'InjustReleasesPlugin',
            fileName: () => 'plugin.js',
        },
    },
});
