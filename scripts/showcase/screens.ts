// Takes pictures of the app as it looks on a phone, and one with three of them side by side. Nothing but the data is made
// up, see fakeFirebase.ts. Needs neither the emulators nor the dev server.
//
// Usage: node scripts/showcase/screens.ts    The results are in scripts/showcase/out
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Browser, chromium, type Page } from '@playwright/test';
import { startServer } from './server.ts';

const OUT = join(import.meta.dirname, 'out');

/** A current phone, with its real number of pixels. */
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
/** Most sites show pictures of this shape without cutting anything off. */
const OVERVIEW = { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 };

/** The same time in every picture, whenever they are taken. */
const NOW = '2027-01-08T22:47:00';
/** Until all messages have arrived and every screen has come in. */
const SETTLED_MS = 1500;

const press = (page: Page, name: RegExp | string) => page.getByRole('button', { name }).click();

/** How to get to each screen from the public chat, where every visit begins. */
const SCREENS: Record<string, (page: Page) => Promise<void>> = {
    'public-chat': async () => {},
    'private-chat': async page => {
        await press(page, /^Back/);
        await press(page, /^Togo/);
    },
    chats: page => press(page, /^Back/),
    fairies: async page => {
        await page.getByRole('textbox', { name: 'Message' }).fill('Ok fine, it was me');
        await press(page, 'Choose a fairy');
    },
};

const IN_OVERVIEW = ['public-chat', 'private-chat', 'chats'];

const pathOf = (name: string) => join(OUT, `${name}.png`);

const takePicture = async (browser: Browser, address: string, name: string, goThere: (page: Page) => Promise<void>) => {
    const page = await browser.newPage({ ...PHONE, locale: 'en-GB' });

    page.setDefaultTimeout(15_000);
    page.on('pageerror', error => console.error(name, error));
    await page.clock.setFixedTime(NOW);
    await page.addInitScript(() => localStorage.setItem('fairy', 'gyuki'));
    await page.goto(`${address}app.html`);
    await page.locator('svg textPath').first().waitFor({ state: 'attached' });

    await goThere(page);
    await page.waitForTimeout(SETTLED_MS);
    await page.screenshot({ path: pathOf(name) });
    console.log(`Took "${name}".`);
};

/** Three phones in the dark room that the app shows around itself on a desktop. */
const composeOverview = async (browser: Browser) => {
    const page = await browser.newPage(OVERVIEW);
    const pictures = IN_OVERVIEW.map(name => `<img src="data:image/png;base64,${readFileSync(pathOf(name), 'base64')}">`);

    await page.setContent(`
        <style>
            body { display: flex; justify-content: center; align-items: center; gap: 88px; height: 100vh; margin: 0; background: radial-gradient(1100px 720px at 50% 55%, #315273, #1c3049 60%, #101c28); }
            img { height: 796px; border-radius: 26px; box-shadow: 0 0 0 2px #9fd6cf, 0 0 0 9px #4c7a86, 0 0 0 11px #16303c, 0 0 0 16px #2d5566, 0 0 0 17px #10222e, 0 0 90px 10px #4fa9b855; }
        </style>
        ${pictures.join('')}
    `);
    await page.screenshot({ path: pathOf('overview') });
    console.log('Took "overview".');
};

const temporary = mkdtempSync(join(tmpdir(), 'screens-'));
const server = await startServer(temporary);
const browser = await chromium.launch();

try {
    mkdirSync(OUT, { recursive: true });
    await Promise.all(Object.entries(SCREENS).map(([name, goThere]) => takePicture(browser, server.address, name, goThere)));
    await composeOverview(browser);
    console.log(`Done, see ${OUT}`);
} finally {
    await browser.close();
    await server.close();
    rmSync(temporary, { recursive: true });
}
