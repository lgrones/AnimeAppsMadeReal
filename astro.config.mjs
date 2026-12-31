import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import mkcert from 'vite-plugin-mkcert';

// In dev the browser reaches the emulators through the dev server. Safari refuses plain http from
// an https page, and a phone on the LAN would look for them on its own localhost.
const auth = 'http://127.0.0.1:9099';

const emulators = {
    '/identitytoolkit.googleapis.com': auth,
    '/securetoken.googleapis.com': auth,
    '/emulator': auth,
    '/.ws': { target: 'http://127.0.0.1:9000', ws: true },
    '/demo-aniapps': 'http://127.0.0.1:5001',
};

export default defineConfig({
    site: 'https://www.aniapps.dev',
    integrations: [react()],
    vite: { plugins: [mkcert()], server: { proxy: emulators } },
    // Compressing would remove the space between a word and a link on the next line.
    compressHTML: false,
    build: { format: 'file' },
    // It covers the text field on phone sizes.
    devToolbar: { enabled: false },
});
