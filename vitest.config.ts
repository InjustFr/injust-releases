import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
    test: {
        projects: [
            { test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], environment: 'node' } },
            {
                test: {
                    name: 'integration',
                    include: ['tests/integration/**/*.test.ts'],
                    environment: 'node',
                    pool: 'forks',
                    testTimeout: 15_000,
                },
            },
            { test: { name: 'plugin', include: ['tests/plugin/**/*.test.ts'], environment: 'node' } },
            { plugins: [vue()], test: { name: 'renderer', include: ['src/renderer/**/*.test.ts'], environment: 'node' } },
        ],
    },
});
