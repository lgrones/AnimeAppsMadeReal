import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createViteServer } from 'vitest/node';

export const ROOT = join(import.meta.dirname, '../..');

const STYLES = 'virtual:messenger-styles';

/** The fonts and styles that the messenger itself loads, so they never have to be listed here as well. */
const messengerStyles = {
    name: 'messenger-styles',
    resolveId: (id: string) => (id === STYLES ? STYLES : null),
    load: (id: string) => {
        if (id !== STYLES) return null;

        const source = readFileSync(join(ROOT, 'src/presentation/components/messenger/Messenger.tsx'), 'utf8');

        return [...source.matchAll(/^import '.+\.css';$/gm)].map(([line]) => line).join('\n');
    },
};

/**
 * Serves the pages of this folder with the components of the app, but with made-up data instead of Firebase. The cache
 * is its own, so a dev server that runs at the same time isn't disturbed.
 */
export const startServer = async (cacheDir: string) => {
    const server = await createViteServer({
        configFile: false,
        root: import.meta.dirname,
        publicDir: join(ROOT, 'public'),
        cacheDir,
        logLevel: 'warn',
        plugins: [messengerStyles],
        resolve: {
            alias: [
                { find: /^@services\/firebase$/, replacement: join(import.meta.dirname, 'fakeFirebase.ts') },
                ...['domain', 'services', 'presentation'].map(layer => ({ find: `@${layer}`, replacement: join(ROOT, 'src', layer) })),
            ],
        },
        server: { host: '127.0.0.1', port: 0, hmr: false, watch: null, fs: { strict: false } },
    });

    await server.listen();

    return { address: server.resolvedUrls?.local[0] ?? '', close: () => server.close() };
};
