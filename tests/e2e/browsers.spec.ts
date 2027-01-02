import { expect, type Page, test } from '@playwright/test';

const logIn = async (page: Page) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Log in to write' }).click();
    await page.getByRole('button', { name: 'Continue as test user' }).click();
    await page.getByLabel('Display name').fill(`Itsuki ${Math.random().toString(36).slice(2, 7).replace(/\d/g, 'x')}`);
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    return page.getByRole('textbox', { name: 'Message' });
};

test('the Enter that confirms Japanese characters does not send', async ({ page }) => {
    const input = await logIn(page);

    await input.fill('にほん');
    // What Safari sends right after the characters are confirmed.
    await input.dispatchEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: false });
    await page.waitForTimeout(300);
    await expect(input).toHaveValue('にほん');
});

test('the field for messages grows with its text and shrinks again', async ({ page }) => {
    const input = await logIn(page);
    const height = async () => (await input.boundingBox())?.height ?? 0;
    const before = await height();

    await input.fill('one two three four five six seven '.repeat(6));
    await expect.poll(height).toBeGreaterThan(before * 2);
    await input.fill('');
    await expect.poll(height).toBe(before);
});

test('emoji on an arc have no outline', async ({ page }) => {
    const input = await logIn(page);

    await input.fill('udon 😊');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.locator('textPath tspan', { hasText: /^😊$/u }).first()).toHaveCSS('stroke', 'none');
});

test('works while the browser blocks site data', async ({ page }) => {
    await page.addInitScript(() => {
        for (const name of ['localStorage', 'sessionStorage']) {
            Object.defineProperty(window, name, { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } });
        }
    });

    const input = await logIn(page);

    await input.fill('Hello');
    await expect(input).toHaveValue('Hello');
});

test('a browser that is too old says so, and the messenger does not start', async ({ page }) => {
    const errors: Error[] = [];

    page.on('pageerror', error => errors.push(error));

    await page.addInitScript(() => {
        CSS.supports = () => false;
        Reflect.deleteProperty(Array.prototype, 'toReversed');
    });

    await page.goto('/');
    await expect(page.getByText('Your browser is too old for the messenger.')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('main')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('the way back from AniList says what is going on, from the start', async ({ page }) => {
    let answer = () => {};

    const isAnswered = new Promise<void>(resolve => { answer = resolve; });

    await page.addInitScript(() => {
        sessionStorage.setItem('anilist-state', 'test');
        sessionStorage.setItem('login-return', '/#chat=ideas');
    });
    await page.route('**/anilistLogin', async route => {
        await isAnswered;
        await route.abort();
    });

    // Without its scripts, the page is what people see until those have loaded.
    const html = await (await page.request.get('/anilist')).text();

    expect(html).toContain('Logging you in…');

    const asked = page.waitForRequest('**/anilistLogin');

    await page.goto('/anilist?code=test&state=test');
    await asked;
    await expect(page.getByText('Logging you in…')).toBeVisible();

    answer();
    await expect(page.getByRole('alert')).toContainText('That did not work');
    await expect(page.getByText('Logging you in…')).toHaveCount(0);

    await page.getByRole('alert').getByRole('link', { name: 'Back to the messenger' }).click();
    await expect(page.getByRole('heading', { name: 'Ideas & news' })).toBeVisible();
});

test('a login with AniList leads back to the ideas if it began there', async ({ page }) => {
    await page.addInitScript(() => {
        sessionStorage.setItem('anilist-state', 'test');
        sessionStorage.setItem('login-return', '/#chat=ideas');
    });

    // The emulator takes this instead of a signed token.
    const token = JSON.stringify({ uid: `anilist-${crypto.randomUUID()}` });

    await page.route('**/anilistLogin', route => route.fulfill({ json: { result: { token, suggestedName: 'Fuu' } } }));
    await page.goto('/anilist?code=test&state=test');
    await expect(page.getByRole('heading', { name: 'Ideas & news' })).toBeVisible();

    // Logged in, and only the name is missing.
    await page.getByRole('button', { name: 'Notifications from Ideas & news' }).click();
    await expect(page.getByLabel('Display name')).toHaveValue('Fuu');
});
