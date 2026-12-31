import { type Browser, type Page, expect, test } from '@playwright/test';

const unique = (text: string) => `${text} ${Math.random().toString(36).slice(2, 7).replace(/\d/g, 'x')}`;

/** Checks elements too, because the page itself hides what sticks out. */
const expectNothingCutOff = async (page: Page) => {
    const width = page.viewportSize()?.width ?? 0;

    for (const element of [page.getByRole('button', { name: /^Account/ }), page.getByRole('textbox', { name: 'Message' }), page.getByText(/ online$/)]) {
        const box = await element.boundingBox();

        expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
    }
};

const logIn = async (page: Page, name: string, { reload } = { reload: true }) => {
    if (reload) await page.goto('/');

    await page.getByRole('button', { name: 'Log in to write' }).click();
    await page.getByRole('button', { name: 'Continue as test user' }).click();
    await page.getByLabel('Display name').fill(name);
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expectNothingCutOff(page);
};

const logInAs = async (browser: Browser, name: string) => {
    const page = await (await browser.newContext()).newPage();

    await logIn(page, name);

    return page;
};

const send = async (page: Page, text: string) => {
    const input = page.getByRole('textbox', { name: 'Message' });

    await input.fill(text);
    await input.press('Enter');
    await expect(input).toHaveValue('');
};

/** One line of text on an arc. */
const arc = (page: Page, text: string) => page.locator('svg textPath', { hasText: text });

/** Notes the angle of every turning arc in every frame. */
const noteAngles = async (page: Page) => {
    await page.evaluate(() => {
        const angles: Record<string, number> = {};

        Object.assign(window, { angles });

        requestAnimationFrame(function note() {
            for (const arc of document.querySelectorAll<SVGElement>('svg[style*="rotate"]')) {
                const angle = Number.parseFloat(arc.style.transform.replace('rotate(', ''));

                if (angle !== 0 && arc.textContent) angles[arc.textContent] = angle;
            }

            requestAnimationFrame(note);
        });
    });

    return {
        /** The last angle an arc was seen at before it stood still or was gone. */
        last: (text: string) =>
            page.evaluate(
                searched => Object.entries((window as unknown as { angles: Record<string, number> }).angles).find(([content]) => content.includes(searched))?.[1],
                text,
            ),
    };
};

const uidOf = async (text: string): Promise<string> => {
    const response = await fetch('http://127.0.0.1:9000/messages.json?ns=demo-aniapps-default-rtdb', { headers: { Authorization: 'Bearer owner' } });
    const messages = Object.values((await response.json()) as Record<string, { uid: string; text: string }>);

    return messages.find(message => message.text === text)?.uid ?? '';
};

test('a guest reads along and everything fits the screen', async ({ page }) => {
    const errors: string[] = [];

    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('svg textPath tspan').first()).toBeAttached();
    await page.waitForTimeout(800);

    const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };

    for (const fairy of await page.locator('[data-sender]').all()) {
        const box = await fairy.boundingBox();

        expect(box && box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height).toBe(true);
    }

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
});

test('sending shows the message to others', async ({ page, browser }) => {
    const reader = await (await browser.newContext()).newPage();

    await reader.goto('/');
    await expect(reader.locator('svg textPath').first()).toBeVisible();
    await logIn(page, 'Fuu');

    await page.getByRole('button', { name: 'Choose a fairy' }).click();

    const fairy = page.getByRole('button', { name: "Write with Yuna's fairy" });

    await fairy.click();
    await expect(fairy).toHaveCount(0);

    const text = unique('hello');

    await page.getByRole('textbox', { name: 'Message' }).fill(text);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(arc(reader, text)).toBeAttached();
    await expect(page.getByRole('button', { name: 'Send' })).toHaveCount(0);

    // The choice also closes without choosing.
    await page.getByRole('button', { name: 'Choose a fairy' }).click();
    await page.mouse.click(5, 5);
    await expect(fairy).toHaveCount(0);
});

test('three people writing at once do not cut off each other', async ({ page: reader, browser }) => {
    const writers = await Promise.all(['Fuu', 'Togo', 'Karin'].map(name => logInAs(browser, name)));

    await reader.goto('/');
    await expect(reader.locator('svg textPath').first()).toBeVisible();

    const angles = await noteAngles(reader);

    const texts = writers.map(() => unique('at once'));

    await Promise.all(writers.map((writer, i) => send(writer, texts[i] ?? '')));

    // They arrive one by one, which takes a while when several tests write to the same chat.
    for (const text of texts) await expect(arc(reader, text)).toBeAttached({ timeout: 15_000 });

    // They are in place once they are not turned anymore. Messages of other tests may still be moving.
    for (const text of texts) await expect(reader.locator('svg[style*="rotate"]', { hasText: text })).toHaveCount(0);

    // An animation that is cut off jumps to its end.
    for (const text of texts) expect((await angles.last(text)) ?? 'never swept in', text).toBeGreaterThan(-15);
});

test('logging in works after the connection was lost', async ({ page }) => {
    await page.addInitScript(() => {
        const Original = window.WebSocket;

        window.WebSocket = class extends Original {
            constructor(url: string | URL, protocols?: string | string[]) {
                super(url, protocols);

                if (String(url).includes('/.ws')) addEventListener('cut-connection', () => this.close());
            }
        };
    });

    await page.goto('/');
    await expect(page.locator('svg textPath').first()).toBeVisible();
    await page.evaluate(() => dispatchEvent(new Event('cut-connection')));
    await logIn(page, 'Fuu', { reload: false });
    await send(page, unique('back again'));
});

test('refusals are explained and the text is kept', async ({ page }) => {
    await logIn(page, 'Togo');

    const input = page.getByRole('textbox', { name: 'Message' });

    await input.fill('look at evil.com');
    await input.press('Enter');
    await expect(page.getByRole('alert')).toHaveText('Links are not allowed here.');
    await expect(input).toHaveValue('look at evil.com');
});

test('history opens by keyboard, loads older messages and deletes own ones', async ({ page }) => {
    await logIn(page, 'Itsuki');

    const text = unique('delete me');

    await send(page, text);
    await expect(arc(page, text)).toBeAttached({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Open history' }).press('Enter');

    const dialog = page.getByRole('dialog');
    const [phone, box] = [await page.getByRole('main').boundingBox(), await dialog.boundingBox()];

    expect(phone && box && box.x > phone.x && box.x + box.width < phone.x + phone.width).toBe(true);

    const own = dialog.getByRole('article').filter({ hasText: text });

    const angles = await noteAngles(page);

    await own.getByRole('button', { name: 'Delete' }).click();
    await own.getByRole('button', { name: 'Really delete?' }).click();
    await expect(own).toHaveCount(0);

    // Its arc sweeps out instead of just being gone.
    await expect(arc(page, text)).toHaveCount(0);
    expect((await angles.last(text)) ?? 'never swept out').toBeLessThan(-60);

    const before = await dialog.getByRole('article').count();

    await dialog.getByRole('button', { name: 'Show older messages' }).click();
    await expect.poll(() => dialog.getByRole('article').count()).toBeGreaterThan(before);
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);
});

test('scrolling back in time brings up older arcs without opening one', async ({ page, isMobile }) => {
    await page.goto('/');

    const newest = page.locator('svg textPath').last();

    await expect(newest).toBeVisible();
    await page.waitForTimeout(800);

    const before = await page.locator('svg g > text').allTextContents();

    if (isMobile) {
        await page.mouse.move(100, 250);
        await page.mouse.down();
        await page.mouse.move(100, 700, { steps: 12 });
        await page.mouse.up();
    } else {
        await page.mouse.move(640, 300);
        await page.mouse.wheel(0, -900);
    }

    await expect.poll(() => page.locator('svg g > text').allTextContents()).not.toEqual(before);

    // The last arc in sight looks like any newest one, with its shadow and the line to its fairy.
    await expect(page.locator('svg[style*="rotate"]')).toHaveCount(0);
    await expect(page.locator('[class*="thread"] line')).toBeAttached();
    await expect(page.locator('[class*="shadow"] path')).not.toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('new messages wait behind a button while someone reads older ones', async ({ page, browser }) => {
    const writer = await logInAs(browser, 'Karin');

    await page.goto('/');
    await expect(page.locator('svg textPath').last()).toBeVisible();
    await page.waitForTimeout(800);

    const box = await page.getByRole('main').boundingBox();
    const x = (box?.x ?? 0) + 100;

    await page.mouse.move(x, 200);
    await page.mouse.down();
    await page.mouse.move(x, 400, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByRole('button', { name: 'Back to the newest message' }).or(page.getByRole('button', { name: /new message/ }))).toBeVisible();

    const text = unique('you missed this');

    await send(writer, text);

    const button = page.getByRole('button', { name: /new message/ });

    await expect(button).toBeVisible();
    await expect(arc(page, text)).toHaveCount(0);
    await button.click();
    await expect(arc(page, text)).toBeAttached({ timeout: 15_000 });
    await expect(button).toHaveCount(0);
});

test('the admin bans a reported user', async ({ page, browser }) => {
    const troll = await logInAs(browser, 'Troll');
    const text = unique('annoying');

    await send(troll, text);

    const [reporter] = await Promise.all([logInAs(browser, 'Karin'), logIn(page, 'Boss')]);

    await reporter.getByRole('button', { name: 'Open history' }).click();

    const reported = reporter.getByRole('article').filter({ hasText: text });

    await reported.getByRole('button', { name: 'Report' }).click();
    await expect(reported.getByRole('button', { name: 'Reported, thank you' })).toBeVisible();

    const adminText = unique('admin here');

    await send(page, adminText);
    await fetch(`http://127.0.0.1:9000/admins/${await uidOf(adminText)}.json?ns=demo-aniapps-default-rtdb`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: 'true' });
    await page.goto('/admin');

    const entry = page.locator('section > div').filter({ hasText: text });

    await entry.getByRole('button', { name: 'Ban Troll' }).click();
    await entry.getByRole('button', { name: 'Ban and remove all their messages?' }).click();
    await expect(entry).toHaveCount(0);
    await expect(troll.getByText('This account can no longer write here.')).toBeVisible();
});

test('logging out and deleting the account', async ({ page }) => {
    await logIn(page, 'Sonoko');

    const text = unique('bye');

    await send(page, text);
    await page.getByRole('button', { name: /^Account/ }).click();
    await page.getByRole('button', { name: 'Delete account' }).click();
    await page.getByRole('button', { name: 'Delete account and all your messages?' }).click();
    await expect(page.getByRole('button', { name: 'Log in to write' })).toBeVisible();
    expect(await uidOf(text)).toBe('');
});
