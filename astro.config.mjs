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

// What Vite supports by default. Astro builds for the newest browsers only, which leaves out prefixes such as -webkit-mask.
// BrowserSupport.astro and the browser tests rely on the same versions.
const cssTarget = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];

export default defineConfig({
    site: 'https://www.aniapps.dev',
    integrations: [react()],
    // The source maps are public like the code. Sentry reads them from the site to show where an error happened.
    vite: { plugins: [mkcert()], server: { proxy: emulators }, build: { cssTarget, sourcemap: true } },
    // Compressing would remove the space between a word and a link on the next line.
    compressHTML: false,
    build: { format: 'file' },
    // It covers the text field on phone sizes.
    devToolbar: { enabled: false },
});
