import { type Browser, type Page, expect, test } from '@playwright/test';

const unique = (text: string) => `${text} ${Math.random().toString(36).slice(2, 7).replace(/\d/g, 'x')}`;

/** Checks elements too, because the page itself hides what sticks out. */
const expectNothingCutOff = async (page: Page) => {
    const width = page.viewportSize()?.width ?? 0;

    for (const element of [page.getByRole('button', { name: /^Back/ }), page.getByRole('textbox', { name: 'Message' }), page.getByText(/ online$/)]) {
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
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(input).toHaveValue('');
};

/** Leaves the open chat, if there is one, and switches to one of the main screens. */
const goTo = async (page: Page, tab: 'Chats' | 'Invite' | 'You') => {
    const tabs = page.getByRole('navigation', { name: 'Main screens' });

    // A private chat may have been opened from the public one.
    await expect(async () => {
        if (!(await tabs.isVisible())) await page.getByRole('button', { name: /^Back/ }).click();

        await expect(tabs).toBeVisible({ timeout: 500 });
    }).toPass();

    await tabs.getByRole('button', { name: new RegExp(`^${tab}`) }).click();
};

/** A message on its arc. It may be wrapped, and then the lines follow each other without a space in the page's text. */
const arc = (page: Page, text: string) => page.locator('svg:has(textPath)', { hasText: new RegExp(text.replaceAll(' ', '\\s*')) });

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
    await expect(page.getByRole('textbox', { name: 'Message' })).toBeFocused();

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

test('the bars at the top and bottom of a screen are equally high', async ({ page }) => {
    const heightOf = async (name: string) => Math.round((await page.locator(name).last().boundingBox())?.height ?? 0);

    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Log in to write' })).toBeVisible();
    expect(await heightOf('[class*="composer"]')).toBe(await heightOf('.glass-header'));

    await logIn(page, 'Fuu');
    expect(await heightOf('form[class*="composer"]')).toBe(await heightOf('.glass-header'));

    await goTo(page, 'You');
    expect(await heightOf('nav[aria-label="Main screens"]')).toBe(await heightOf('.glass-header'));
});

test('Enter sends with a keyboard and breaks the line on touch screens', async ({ page, isMobile }) => {
    await logIn(page, 'Fuu');

    const input = page.getByRole('textbox', { name: 'Message' });

    await input.fill('evil.com');
    await input.press('Enter');

    if (isMobile) await expect(input).toHaveValue('evil.com\n');
    else await expect(page.getByRole('alert')).toBeVisible();
});

test('refusals are explained and the text is kept', async ({ page }) => {
    await logIn(page, 'Togo');

    const input = page.getByRole('textbox', { name: 'Message' });

    await input.fill('look at evil.com');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByRole('alert')).toHaveText('Links are not allowed here.');
    await expect(page.getByRole('alert')).toHaveCSS('color', 'rgb(255, 180, 174)');
    await expect(input).toHaveValue('look at evil.com');
    // Without the focus, phones close the keyboard.
    await expect(input).toBeFocused();

    // Nothing has been pushed out of the screen to show the text.
    await expect(page.getByRole('heading', { name: 'Public chat' })).toBeInViewport({ ratio: 1 });
    expect(await page.getByRole('main').evaluate(main => main.scrollTop)).toBe(0);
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
        const box = await page.getByRole('main').boundingBox();

        await page.mouse.move((box?.x ?? 0) + 100, 300);

        // More than one message, because one that arrives right now would make up for the first step.
        for (let step = 0; step < 4; step += 1) await page.mouse.wheel(0, -100);
    }

    await expect.poll(() => page.locator('svg g > text').allTextContents()).not.toEqual(before);

    // The last arc in sight looks like any newest one, with its shadow and the line to its fairy.
    await expect(page.locator('svg[style*="rotate"]')).toHaveCount(0);
    await expect(page.locator('[class*="thread"] line')).toBeAttached();
    await expect(page.locator('[class*="shadow"] path')).not.toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the chat follows the finger and snaps to a message when it lets go', async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || !isMobile, 'Only Chromium can play real touches');

    await page.goto('/');
    await expect(page.locator('svg textPath').last()).toBeVisible();
    await page.waitForTimeout(800);

    const client = await page.context().newCDPSession(page);

    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 60, y }] });

    // The message that is being pushed out is half faded.
    const between = page.locator('svg[class*="layer"]:not([opacity="1"])');

    await touch('touchStart', 250);

    for (let y = 255; y <= 275; y += 5) await touch('touchMove', y);

    // Held between two messages, for as long as the finger stays.
    await expect(between).not.toHaveCount(0);
    await page.waitForTimeout(500);
    await expect(between).not.toHaveCount(0);

    await touch('touchEnd');
    await expect(between).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the chat follows a trackpad and snaps to a message once it rests', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Phones have no trackpad');

    await page.goto('/');
    await expect(page.locator('svg textPath').last()).toBeVisible();
    await page.waitForTimeout(800);

    const box = await page.getByRole('main').boundingBox();

    await page.mouse.move((box?.x ?? 0) + 100, 300);

    const between = page.locator('svg[class*="layer"]:not([opacity="1"])');
    let wasBetween = false;

    for (let step = 0; step < 30; step += 1) {
        await page.mouse.wheel(0, -5);

        wasBetween ||= (await between.count()) > 0;
    }

    expect(wasBetween).toBe(true);
    await expect(between).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Back to the newest message|new message/ })).toBeVisible();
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

test('messages from before there were accounts offer no private chat', async ({ page }) => {
    await logIn(page, 'Karin');
    await page.getByRole('button', { name: 'Open history' }).click();

    const old = page.getByRole('article').filter({ hasText: 'Roger that.' }).first();

    await expect(old.getByRole('button', { name: 'Report' })).toBeVisible();
    await expect(old.getByRole('button', { name: 'Write privately' })).toHaveCount(0);
});

const openChat = async (page: Page, name: RegExp) => {
    await goTo(page, 'Chats');
    await page.getByRole('listitem').getByRole('button', { name }).click();
};

test('two people write to each other privately', async ({ page: fuu, browser }) => {
    const [togo] = await Promise.all([logInAs(browser, 'Togo'), logIn(fuu, 'Fuu')]);
    const [hello, first, answer] = [unique('hello all'), unique('just for you'), unique('thanks')];

    await send(togo, hello);
    await fuu.getByRole('button', { name: 'Open history' }).click();
    await fuu.getByRole('article').filter({ hasText: hello }).getByRole('button', { name: 'Write privately' }).click();
    await expect(fuu.getByRole('heading', { name: 'Togo' })).toBeVisible();
    await fuu.getByRole('textbox', { name: 'Message' }).fill(first);
    await fuu.getByRole('button', { name: 'Send' }).click();
    await expect(arc(fuu, first)).toBeAttached();
    await expect(fuu.getByText('Waiting for Togo to answer…')).toBeVisible();

    // Togo sees that something is waiting, but nothing of it in the public chat.
    await expect(togo.getByRole('button', { name: 'Back, 1 unread' })).toBeVisible();
    await expect(arc(togo, first)).toHaveCount(0);
    await goTo(togo, 'Chats');
    await expect(togo.getByRole('button', { name: /^Public chat/ })).toContainText(/[2-9]\d* online|1\d+ online/);
    await openChat(togo, /Fuu.*1 unread/);
    await expect(arc(togo, first)).toBeAttached();
    await send(togo, answer);
    await expect(arc(fuu, answer)).toBeAttached();
    await send(fuu, unique('you are welcome'));

    // The chat survives a reload, and the back button leads to the list instead of leaving the site.
    await togo.reload();
    await expect(togo.getByRole('heading', { name: 'Fuu' })).toBeVisible();
    await expect(arc(togo, answer)).toBeAttached();
    await togo.goBack();
    await expect(togo.getByRole('heading', { name: 'Chats' })).toBeVisible();
    await togo.goForward();
    await expect(arc(togo, answer)).toBeAttached();

    await togo.getByRole('button', { name: 'Block Fuu' }).click();
    await togo.getByRole('dialog').getByRole('button', { name: 'Block' }).click();
    await expect(togo.getByText('You blocked Fuu.')).toBeVisible();
    await fuu.getByRole('textbox', { name: 'Message' }).fill('hey?');
    await fuu.getByRole('button', { name: 'Send' }).click();
    await expect(fuu.getByRole('alert')).toHaveText(/blocked/);

    // Back in public, nothing of the private chat is left on screen. The unsent text waits where it belongs.
    await openChat(fuu, /^Public chat/);
    await expect(fuu.getByRole('textbox', { name: 'Message' })).toHaveValue('');
    await expect(arc(fuu, first)).toHaveCount(0);
    await openChat(fuu, /^Togo/);
    await expect(fuu.getByRole('textbox', { name: 'Message' })).toHaveValue('hey?');
    await expect(fuu.getByRole('button', { name: /unread/ })).toHaveCount(0);
});

test('an invitation link leads through the login into a private chat', async ({ page: fuu, browser }) => {
    const togo = await (await browser.newContext()).newPage();

    await logIn(fuu, 'Fuu');
    await goTo(fuu, 'Invite');

    const field = fuu.getByLabel('Your link');

    await expect(field).toHaveValue(/#invite=/);

    const link = await field.inputValue();

    await togo.goto(link);
    await expect(togo.getByText('Fuu would like to write to you privately.')).toBeVisible();
    expect(togo.url()).not.toContain('invite');
    await togo.getByRole('button', { name: 'Log in to accept' }).click();
    await togo.getByRole('button', { name: 'Continue as test user' }).click();
    await togo.getByLabel('Display name').fill('Togo');
    await togo.getByRole('button', { name: 'Save name' }).click();
    await togo.getByRole('button', { name: 'Accept' }).click();
    await expect(togo.getByRole('heading', { name: 'Fuu' })).toBeVisible();
    await expect(togo.getByRole('dialog')).toHaveCount(0);

    // Both can write as much as they like, nobody has to wait.
    const texts = [unique('first'), unique('second')];

    for (const text of texts) {
        await send(togo, text);
        await expect(arc(togo, text)).toBeAttached();
        await togo.waitForTimeout(600);
    }

    await openChat(fuu, /Togo.*unread/);

    for (const text of texts) await expect(arc(fuu, text)).toBeAttached();

    // The same as a typed code, and only once per person.
    await goTo(togo, 'Chats');
    await togo.getByRole('button', { name: 'Enter a code' }).click();
    await togo.getByLabel('Code or link').fill('abcd');
    await togo.getByRole('button', { name: 'Continue' }).click();
    await expect(togo.getByRole('alert')).toBeVisible();
    await togo.getByLabel('Code or link').fill(link.split('=')[1]?.toLowerCase() ?? '');
    await togo.getByRole('button', { name: 'Continue' }).click();
    await togo.getByRole('button', { name: 'Accept' }).click();
    await expect(arc(togo, texts[1] ?? '')).toBeAttached();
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
    await goTo(page, 'You');
    await page.getByRole('button', { name: 'Delete account' }).click();
    await page.getByRole('button', { name: 'Delete account and all your messages?' }).click();
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    expect(await uidOf(text)).toBe('');
});

test('the admin removes a message that nobody reported', async ({ page, browser }) => {
    const [author, text, adminText] = [await logInAs(browser, 'Fuu'), unique('off topic'), unique('admin again')];

    await send(author, text);
    await logIn(page, 'Boss');
    await send(page, adminText);
    await fetch(`http://127.0.0.1:9000/admins/${await uidOf(adminText)}.json?ns=demo-aniapps-default-rtdb`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: 'true' });
    await page.goto('/admin');

    const entry = page.getByRole('article').filter({ hasText: text });

    await entry.getByRole('button', { name: 'Remove' }).click();
    await entry.getByRole('button', { name: 'Really remove?' }).click();
    await expect(entry).toHaveCount(0);
    await expect(arc(author, text)).toHaveCount(0);
    expect(await uidOf(text)).toBe('');
});

test('About and Privacy lead back to where they were opened', async ({ page }) => {
    await page.goto('/');
    await goTo(page, 'You');

    for (const name of ['Privacy', 'About']) {
        const entries = await page.evaluate(() => history.length);

        await page.getByRole('region', { name: 'You' }).getByRole('link', { name }).click();
        await page.getByRole('link', { name: 'Back to the messenger' }).click();
        await expect(page.getByRole('heading', { name: 'You', exact: true })).toBeVisible();

        // Going back must not add entries of its own.
        expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(entries + 1);
    }

    // Without a place to go back to, it still leads to the messenger.
    await page.goto('about:blank');
    await page.goto('/privacy');
    await page.getByRole('link', { name: 'Back to the messenger' }).click();
    await expect(page.getByRole('heading', { name: 'Public chat' })).toBeVisible();
});

test('the fairy chosen on the You screen writes the messages, also after a reload', async ({ page }) => {
    await logIn(page, 'Fuu');
    await goTo(page, 'You');

    for (const name of ['Togo', 'Itsuki']) await page.getByRole('button', { name: `Write with ${name}'s fairy` }).click();

    await page.reload();
    await expect(page.getByRole('button', { name: "Write with Itsuki's fairy" })).toHaveAttribute('aria-pressed', 'true');
    await goTo(page, 'Chats');
    await page.getByRole('button', { name: /^Public chat/ }).click();
    await expect(page.getByRole('button', { name: 'Choose a fairy' }).locator('img')).toHaveAttribute('src', /Kodama/);
});

test('only phones offer to add the messenger to the home screen', async ({ page, isMobile }) => {
    await page.goto('/');
    await goTo(page, 'You');
    await expect(page.getByRole('link', { name: 'Privacy' }).last()).toBeVisible();

    const button = page.getByRole('button', { name: 'Add to home screen' });

    if (!isMobile) return expect(button).toHaveCount(0);

    await button.click();
    await expect(page.getByRole('dialog', { name: 'Add to home screen' }).getByRole('listitem').first()).toBeVisible();
});

test('a link from a notification opens the private chat, with the list behind it', async ({ page: fuu, browser }) => {
    const togo = await logInAs(browser, 'Togo');
    const hello = unique('hello there');

    await send(togo, hello);
    await logIn(fuu, 'Fuu');
    await fuu.getByRole('button', { name: 'Open history' }).click();
    await fuu.getByRole('article').filter({ hasText: hello }).getByRole('button', { name: 'Write privately' }).click();
    await fuu.getByRole('textbox', { name: 'Message' }).fill('psst');
    await fuu.getByRole('button', { name: 'Send' }).click();
    await expect(fuu.getByText('Waiting for Togo to answer…')).toBeVisible();

    await fuu.goto('about:blank');
    await fuu.goto(`/#chat=${await uidOf(hello)}`);
    await expect(fuu.getByRole('heading', { name: 'Togo' })).toBeVisible();
    expect(fuu.url()).not.toContain('chat=');
    await fuu.goBack();
    await expect(fuu.getByRole('heading', { name: 'Chats' })).toBeVisible();
});

test('a saved login that is worthless turns into a visit as guest', async ({ page }) => {
    await logIn(page, 'Fuu');

    // Like after a restart of the emulators: the login has run out, and nobody knows it anymore.
    await page.evaluate(() => new Promise<void>(resolve => {
        const opening = indexedDB.open('firebaseLocalStorageDb');

        opening.onsuccess = () => {
            const logins = opening.result.transaction('firebaseLocalStorage', 'readwrite').objectStore('firebaseLocalStorage');
            const reading = logins.getAll();

            reading.onsuccess = () => {
                const [login] = reading.result;

                Object.assign(login.value.stsTokenManager, { expirationTime: 0, refreshToken: 'gone' });
                logins.put(login).onsuccess = () => resolve();
            };
        };
    }));

    await page.reload();
    await expect(page.getByRole('button', { name: 'Log in to write' })).toBeVisible();
    await expect(page.locator('svg textPath').first()).toBeVisible();
});
