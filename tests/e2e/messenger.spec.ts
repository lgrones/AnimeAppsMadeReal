import { type Browser, type Locator, type Page, expect, test } from '@playwright/test';

const unique = (text: string) => `${text} ${Math.random().toString(36).slice(2, 7).replace(/\d/g, 'x')}`;

/** Checks elements too, because the page itself hides what sticks out. */
const expectNothingCutOff = async (page: Page) => {
    const width = page.viewportSize()?.width ?? 0;

    for (const element of [page.getByRole('button', { name: /^Back/ }), page.getByRole('textbox', { name: 'Message' }), page.getByText(/ online$/)]) {
        const box = await element.boundingBox();

        expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
    }
};

/** Everybody gets a few letters behind their name, because no name can exist twice. */
const logIn = async (page: Page, name: string, { reload } = { reload: true }) => {
    if (reload) await page.goto('/');

    await page.getByRole('button', { name: 'Log in to write' }).click();
    await page.getByRole('button', { name: 'Continue as test user' }).click();
    await page.getByLabel('Display name').fill(unique(name));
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
    await expect(page.getByRole('button', { name: 'Sending' })).toHaveCount(0);
};

/** Leaves the open chat, if there is one, and switches to one of the main screens. */
const goTo = async (page: Page, tab: 'Chats' | 'Invite' | 'You' | 'Admin') => {
    const tabs = page.getByRole('navigation', { name: 'Main screens' });

    // A private chat may have been opened from the public one.
    await expect(async () => {
        if (!(await tabs.isVisible())) await page.getByRole('button', { name: /^Back/ }).click();

        await expect(tabs).toBeVisible({ timeout: 500 });
    }).toPass();

    await tabs.getByRole('button', { name: new RegExp(`^${tab}`) }).click();
};

/** A message on its arc. It may be wrapped, and then the lines follow each other without a space in the page's text. */
/** Where a line breaks on an arc, the space is gone. With wide letters that also happens to short texts. */
const onArc = (text: string) => new RegExp(text.replaceAll(' ', '\\s*'));

const arc = (page: Page, text: string) => page.locator('svg:has(textPath)', { hasText: onArc(text) });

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
                searched => Object.entries((window as unknown as { angles: Record<string, number> }).angles).find(([content]) => searched.test(content))?.[1],
                onArc(text),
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
    // Only messages have a name in a tspan. What is there from the beginning doesn't sweep in.
    await expect(reader.locator('svg textPath tspan').first()).toBeAttached();

    const angles = await noteAngles(reader);

    const texts = writers.map(() => unique('at once'));

    await Promise.all(writers.map((writer, i) => send(writer, texts[i] ?? '')));

    // They arrive one by one, which takes a while when several tests write to the same chat.
    for (const text of texts) await expect(arc(reader, text)).toBeAttached({ timeout: 15_000 });

    // They are in place once they are not turned anymore. Messages of other tests may still be moving.
    for (const text of texts) await expect(reader.locator('svg[style*="rotate"]', { hasText: onArc(text) })).toHaveCount(0);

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

    const dialog = page.getByRole('dialog', { name: 'History' });
    const [phone, box] = [await page.getByRole('main').boundingBox(), await dialog.boundingBox()];

    expect(phone && box && box.x > phone.x && box.x + box.width < phone.x + phone.width).toBe(true);

    const own = dialog.getByRole('article').filter({ hasText: text });

    const angles = await noteAngles(page);

    // Changing one's mind only closes the question, not the history below it.
    await own.getByRole('button', { name: 'Delete' }).click();
    await page.waitForTimeout(700);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog', { name: 'Delete message?' })).toHaveCount(0);
    await expect(own).toBeVisible();

    await own.getByRole('button', { name: 'Delete' }).click();
    await page.waitForTimeout(700);
    await page.getByRole('dialog', { name: 'Delete message?' }).getByRole('button', { name: 'Delete' }).click();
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

    await page.clock.install();
    await page.goto('/');
    await expect(page.locator('svg textPath').last()).toBeVisible();
    await page.waitForTimeout(800);

    const box = await page.getByRole('main').boundingBox();

    await page.mouse.move((box?.x ?? 0) + 100, 300);

    const between = page.locator('svg[class*="layer"]:not([opacity="1"])');

    // A slow machine would let the chat come to rest after every step, or show nothing of the way. So the time stands still.
    await page.clock.pauseAt(Date.now() + 1_000);

    await Promise.all(Array.from({ length: 30 }, () => page.mouse.wheel(0, -5)));

    await expect(async () => {
        await page.clock.runFor(16);
        expect(await between.count()).toBeGreaterThan(0);
    }).toPass();

    await page.clock.resume();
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
    await expect(fuu.getByText(/Waiting for Togo \w+ to answer…/)).toBeVisible();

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
    await expect(togo.getByText(/^You blocked Fuu \w+\.$/)).toBeVisible();
    await expect(togo.getByRole('button', { name: 'Block Fuu' })).toHaveCount(0);
    await fuu.getByRole('textbox', { name: 'Message' }).fill('hey?');
    await fuu.getByRole('button', { name: 'Send' }).click();
    await expect(fuu.getByRole('alert')).toHaveText(/blocked/);

    // Back in public, nothing of the private chat is left on screen. The unsent text waits where it belongs.
    await openChat(fuu, /^Public chat/);
    await expect(fuu.getByRole('textbox', { name: 'Message' })).toHaveValue('');
    await expect(arc(fuu, first)).toHaveCount(0);
    await openChat(fuu, /^Togo/);
    await expect(fuu.getByRole('textbox', { name: 'Message' })).toHaveValue('hey?');

    // The way back is where the input was.
    await togo.getByRole('button', { name: 'Unblock' }).click();
    await expect(togo.getByRole('textbox', { name: 'Message' })).toBeVisible();
    await expect(togo.getByText('online', { exact: true })).toBeVisible();
    await fuu.context().close();
    await expect(togo.getByText('offline', { exact: true })).toBeVisible();
});

/** Counts the sounds that start from now on. */
const noteSounds = (page: Page) =>
    page.addInitScript(() => {
        const { start } = AudioBufferSourceNode.prototype;

        Object.assign(window, { sounds: 0 });

        AudioBufferSourceNode.prototype.start = function count(...args) {
            (window as unknown as { sounds: number }).sounds += 1;
            start.apply(this, args);
        };

        // GitHub's machines have no sound card, and Firefox would wait for one forever.
        AudioContext.prototype.resume = async () => {};
    });

const soundsOf = (page: Page) => page.evaluate(() => (window as unknown as { sounds: number }).sounds);

test('messages from others make a sound until it is turned off', async ({ page: fuu, browser }) => {
    const togo = await (await browser.newContext()).newPage();

    await Promise.all([noteSounds(togo), noteSounds(fuu)]);
    await Promise.all([logIn(togo, 'Togo'), logIn(fuu, 'Fuu')]);

    const [hello, first, answer, more] = [unique('hello all'), unique('just for you'), unique('thanks'), unique('one more')];

    await send(togo, hello);
    await fuu.getByRole('button', { name: 'Open history' }).click();
    await fuu.getByRole('article').filter({ hasText: hello }).getByRole('button', { name: 'Write privately' }).click();
    await expect(fuu.getByRole('heading', { name: 'Togo' })).toBeVisible();

    // Other tests write in the public chat at the same time. From here on, only these two do.
    const before = await soundsOf(fuu);

    await send(fuu, first);
    await expect(arc(fuu, first)).toBeAttached();
    await openChat(togo, /Fuu.*1 unread/);
    await expect(arc(togo, first)).toBeAttached();

    const beforeAnswer = await soundsOf(togo);

    await send(togo, answer);
    await expect(arc(togo, answer)).toBeAttached();
    await expect(arc(fuu, answer)).toBeAttached();
    await expect.poll(() => soundsOf(fuu)).toBe(before + 1);
    expect(await soundsOf(togo)).toBe(beforeAnswer);

    const toggle = fuu.getByRole('switch', { name: 'Sound for new messages' });

    await goTo(fuu, 'You');
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();

    // The way here led through the public chat.
    const beforeMore = await soundsOf(fuu);

    await openChat(fuu, /Togo/);
    await expect(arc(fuu, answer)).toBeAttached();

    // The server takes one private message per second.
    await togo.waitForTimeout(1_000);
    await send(togo, more);
    await expect(arc(fuu, more)).toBeAttached();
    expect(await soundsOf(fuu)).toBe(beforeMore);

    // Turning it on again plays it once.
    await goTo(fuu, 'You');
    await toggle.click();
    await expect(toggle).toBeChecked();
    await expect.poll(() => soundsOf(fuu)).toBe(beforeMore + 1);
});

test('an invitation link leads through the login into a private chat', async ({ page: fuu, browser }) => {
    const togo = await (await browser.newContext()).newPage();

    await logIn(fuu, 'Fuu');
    await goTo(fuu, 'Invite');

    const field = fuu.getByLabel('Your link');

    await expect(field).toHaveValue(/#invite=/);

    const link = await field.inputValue();

    await togo.goto(link);
    await expect(togo.getByText(/Fuu \w+ would like to write to you privately\./)).toBeVisible();
    expect(togo.url()).not.toContain('invite');
    await togo.getByRole('button', { name: 'Log in to accept' }).click();
    await togo.getByRole('button', { name: 'Continue as test user' }).click();
    await togo.getByLabel('Display name').fill(unique('Togo'));
    await togo.getByRole('button', { name: 'Save name' }).click();
    await togo.getByRole('button', { name: 'Accept' }).click();
    await expect(togo.getByRole('heading', { name: 'Fuu' })).toBeVisible();
    await expect(togo.getByRole('dialog')).toHaveCount(0);

    // Both can write as much as they like, nobody has to wait.
    const texts = [unique('first'), unique('second')];

    for (const text of texts) {
        await send(togo, text);
        await expect(arc(togo, text)).toBeAttached();
        await togo.waitForTimeout(1_100);
    }

    await openChat(fuu, /Togo.*unread/);

    for (const text of texts) await expect(arc(fuu, text)).toBeAttached();

    // The same as a typed code, and only once per person.
    await goTo(togo, 'Chats');
    await togo.getByRole('button', { name: 'Add a friend' }).click();
    await togo.getByRole('button', { name: 'Invite them yourself' }).click();
    await expect(togo.getByLabel('Your link')).toBeVisible();
    await expect(togo.getByRole('dialog')).toHaveCount(0);
    await goTo(togo, 'Chats');
    await togo.getByRole('button', { name: 'Add a friend' }).click();

    const code = link.split('=')[1] ?? '';
    const codeField = togo.getByLabel("Your friend's code");

    await expect(codeField).toBeFocused();
    await codeField.pressSequentially(`${code.slice(0, 4).toLowerCase()}-`);
    await expect(togo.getByRole('button', { name: 'Continue' })).toBeDisabled();
    // With a typo in the third box. What was typed stays, and only that letter has to be replaced.
    await codeField.fill(`${code.slice(0, 2)}${code[2] === 'X' ? 'Y' : 'X'}${code.slice(3)}`);
    await togo.getByRole('button', { name: 'Continue' }).click();
    await expect(togo.getByRole('alert')).toContainText('check for typos');

    const box = await codeField.boundingBox();

    await codeField.click({ position: { x: ((box?.width ?? 0) * 2.4) / 8, y: 10 } });
    await expect(togo.locator('[data-next]').nth(2)).toHaveAttribute('data-next', 'true');
    await togo.keyboard.type((code[2] ?? '').toLowerCase());
    await expect(codeField).toHaveValue(code);
    await expect(togo.getByRole('alert')).toHaveCount(0);
    await togo.getByRole('button', { name: 'Continue' }).click();
    await togo.getByRole('button', { name: 'Accept' }).click();
    await expect(arc(togo, texts[1] ?? '')).toBeAttached();
});

test('the admin bans a reported user', async ({ page, browser }) => {
    // Three people log in, one after the other for the most part.
    test.slow();

    const troll = await logInAs(browser, 'Troll');
    const text = unique('annoying');

    await send(troll, text);

    const [reporter] = await Promise.all([logInAs(browser, 'Karin'), logIn(page, 'Boss')]);

    await reporter.getByRole('button', { name: 'Open history' }).click();

    const reported = reporter.getByRole('article').filter({ hasText: text });

    await reported.getByRole('button', { name: 'Report' }).click();
    await expect(reported.getByText('Thank you!')).toBeVisible();

    const adminText = unique('admin here');

    await send(page, adminText);
    await fetch(`http://127.0.0.1:9000/admins/${await uidOf(adminText)}.json?ns=demo-aniapps-default-rtdb`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: 'true' });
    await goTo(page, 'Admin');
    await expect(page.locator('.panel').filter({ hasText: text })).toBeVisible();

    // The open page follows when the author changes the text.
    const edited = unique('still annoying');

    await troll.getByRole('button', { name: 'Open history' }).click();
    await troll.getByRole('article').filter({ hasText: text }).getByRole('button', { name: 'Edit' }).click();
    await troll.getByRole('textbox', { name: 'Edit message' }).fill(edited);
    // Edits count as messages for the limit, and the last one may just have been sent.
    await troll.waitForTimeout(2_100);
    await troll.getByRole('button', { name: 'Save' }).click();
    await expect(troll.getByRole('textbox', { name: 'Edit message' })).toHaveCount(0);
    await troll.getByRole('button', { name: 'Close' }).click();

    const entry = page.locator('.panel').filter({ hasText: `Before it was edited: “${text}”` });

    await expect(entry.getByRole('article')).toContainText(edited);

    await entry.getByRole('button', { name: 'Ban Troll' }).click();
    await page.waitForTimeout(700);
    await page.getByRole('dialog', { name: /^Ban Troll \w+\?/ }).getByRole('button', { name: 'Ban' }).click();
    await expect(entry).toHaveCount(0);
    await expect(troll.getByText('This account can no longer write here.')).toBeVisible();
});

test('logging out and deleting the account', async ({ page }) => {
    await logIn(page, 'Sonoko');

    const text = unique('bye');

    await send(page, text);
    await goTo(page, 'You');

    // A double-click only opens the question.
    await page.getByRole('button', { name: 'Delete account' }).dblclick();
    await page.waitForTimeout(1_000);
    await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click();
    await expect(page.getByRole('button', { name: 'Continue as test user' })).toBeVisible();
    expect(await uidOf(text)).toBe('');
});

test('the admin removes a message that nobody reported', async ({ page, browser }) => {
    const [author, text, adminText] = [await logInAs(browser, 'Fuu'), unique('off topic'), unique('admin again')];

    await send(author, text);
    await logIn(page, 'Boss');
    await send(page, adminText);
    await fetch(`http://127.0.0.1:9000/admins/${await uidOf(adminText)}.json?ns=demo-aniapps-default-rtdb`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: 'true' });
    await goTo(page, 'Admin');
    await page.getByRole('button', { name: 'Messages' }).click();

    const entry = page.getByRole('article').filter({ hasText: text });

    await entry.getByRole('button', { name: 'Remove' }).click();
    await page.waitForTimeout(700);
    await page.getByRole('dialog', { name: 'Remove message?' }).getByRole('button', { name: 'Remove' }).click();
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
        // Until the page has loaded, the link only leads to the public chat.
        await page.waitForURL(`/${name.toLowerCase()}`);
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
    await expect(page.getByRole('link', { name: 'Privacy' })).toBeVisible();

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
    await expect(fuu.getByText(/Waiting for Togo \w+ to answer…/)).toBeVisible();

    await fuu.goto('about:blank');
    await fuu.goto(`/#chat=${await uidOf(hello)}`);
    await expect(fuu.getByRole('heading', { name: 'Togo' })).toBeVisible();
    expect(fuu.url()).not.toContain('chat=');
    // Browsers skip what a page adds to the history before anybody has touched it.
    await fuu.getByRole('heading', { name: 'Togo' }).click();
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

test('what is typed while a message is on its way stays', async ({ page }) => {
    await logIn(page, 'Fuu');

    let answer = () => {};
    const answered = new Promise<void>(resolve => { answer = resolve; });

    await page.route('**/sendMessage', async route => {
        await answered;
        await route.continue();
    });

    const input = page.getByRole('textbox', { name: 'Message' });

    await input.fill(unique('first'));
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(input).toHaveValue('');
    await input.pressSequentially('second');
    answer();
    await expect(page.getByRole('button', { name: 'Sending' })).toHaveCount(0);
    await expect(input).toHaveValue('second');

    // What could not be sent comes back, in front of what was typed since. The reason goes once the text changes.
    await page.unroute('**/sendMessage');
    await page.route('**/sendMessage', route => route.abort());
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(input).toHaveValue('second');
    await input.press('End');
    await input.pressSequentially('!');
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('closing one of two tabs leaves the other one online', async ({ page, context }) => {
    await logIn(page, 'Fuu');

    const text = unique('two tabs');

    await send(page, text);

    const uid = await uidOf(text);

    const countTabs = async () => {
        const response = await fetch(`http://127.0.0.1:9000/presence/${uid}.json?ns=demo-aniapps-default-rtdb`, { headers: { Authorization: 'Bearer owner' } });

        return Object.keys((await response.json()) ?? {}).length;
    };

    const second = await context.newPage();

    await second.goto('/');
    await expect.poll(countTabs).toBe(2);
    await second.close();
    await expect.poll(countTabs).toBe(1);
});

test('a keyboard that makes the page lower does not make the fairies smaller', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Only phones have such a keyboard');

    await logIn(page, 'Fuu');
    await expect(page.locator('svg textPath').last()).toBeVisible();
    await page.waitForTimeout(800);

    const widths = () => page.locator('[data-sender]').evaluateAll(fairies => fairies.map(fairy => Math.round(fairy.getBoundingClientRect().width)));
    const [before, size] = [await widths(), page.viewportSize() ?? { width: 0, height: 0 }];
    const input = page.getByRole('textbox', { name: 'Message' });

    // A long draft takes away height as well.
    await input.fill('a\nb\nc\nd\ne');
    await page.waitForTimeout(300);
    expect(await widths()).toEqual(before);

    await input.fill('');
    await input.focus();
    await page.setViewportSize({ width: size.width, height: size.height - 300 });
    await page.waitForTimeout(300);
    expect(await widths()).toEqual(before);

    // The newest message is still in sight, above the field. Safari's own check for that always fails for text in an SVG.
    // A new message may just be on its way in.
    const isInSight = async () => {
        const [message, field] = [await page.locator('svg g g > text').last().boundingBox(), await input.boundingBox()];

        return message !== null && field !== null && message.y > 0 && message.y + message.height < field.y;
    };

    await expect.poll(isInSight).toBe(true);
});

test('the public chat has a bell for members', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'The others ask differently, or have no notifications here');

    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Log in to write' })).toBeVisible();

    const bell = page.getByRole('button', { name: 'Notifications from Public chat' });

    // Guests learn that they need an account, and can log in right there.
    await bell.click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toContainText('belong to an account');
    await expect(page.getByRole('button', { name: 'Continue as test user' })).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
    await logIn(page, 'Fuu');

    await expect(bell).toHaveAttribute('aria-pressed', 'false');

    // This browser refuses without asking, and the messenger says so.
    await bell.click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toContainText('does not allow notifications');
    await expect(page.getByRole('dialog').getByRole('listitem').first()).toContainText('icon next to the address');
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('without notifications in the browser, the bell says why', async ({ page, browserName }) => {
    await page.addInitScript(() => { delete (window as { PushManager?: unknown }).PushManager; });
    await page.goto('/');
    await page.getByRole('button', { name: 'Notifications from Public chat' }).click();

    const dialog = page.getByRole('dialog', { name: 'Notifications' });

    // WebKit plays an iPhone here, where the home screen helps.
    if (browserName === 'webkit') await expect(dialog.getByRole('listitem').filter({ hasText: 'Add to Home Screen' })).toBeVisible();
    else await expect(dialog).toContainText("This browser can't show notifications");

    await dialog.getByRole('button', { name: 'Got it' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

/** A browser that allows notifications, without a real push service behind it. */
const pretendToHaveNotifications = (page: Page) =>
    page.addInitScript(() => {
        const endpoint = `https://fcm.googleapis.com/fcm/send/${crypto.randomUUID()}`;

        let subscription: object | null = null;

        const pushManager = {
            getSubscription: async () => subscription,
            subscribe: async () => {
                subscription = {
                    endpoint,
                    toJSON: () => ({ endpoint, keys: { p256dh: 'x'.repeat(87), auth: 'y'.repeat(22) } }),
                    unsubscribe: async () => { subscription = null; },
                };

                return subscription;
            },
        };

        const registration = { pushManager, getNotifications: async () => [] };
        const notification = { permission: 'granted', requestPermission: async () => 'granted' };

        // WebKit has none of these here.
        Object.defineProperty(window, 'PushManager', { value: class {}, configurable: true });
        Object.defineProperty(window, 'Notification', { value: notification, configurable: true });
        Object.defineProperty(navigator, 'serviceWorker', { value: { register: async () => registration, getRegistration: async () => registration, ready: Promise.resolve(registration) } });
    });

/** As if the user changed it in the settings of the device while the messenger stays open. */
const setPermission = (page: Page, permission: 'granted' | 'denied') =>
    page.evaluate(value => Object.assign(Notification, { permission: value, requestPermission: async () => value }), permission);

test('notifications that were blocked for a while come back as they were', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only there can a test pretend to have notifications');

    await pretendToHaveNotifications(page);
    await logIn(page, 'Fuu');
    await goTo(page, 'You');

    const [privately, ideas] = [page.getByRole('switch', { name: 'Private messages' }), page.getByRole('switch', { name: 'Ideas & news' })];

    for (const toggle of [privately, ideas]) {
        const isSaved = page.waitForResponse('**/saveDevice');

        await toggle.click();
        await isSaved;
        await expect(toggle).toBeChecked();
    }

    await goTo(page, 'Chats');
    await page.getByRole('button', { name: /^Public chat/ }).click();
    await setPermission(page, 'denied');

    const bell = page.getByRole('button', { name: 'Notifications from Public chat' });

    await bell.click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toContainText('does not allow notifications');
    await page.getByRole('button', { name: 'Got it' }).click();

    // Without a reload, as the steps for installed apps say.
    await setPermission(page, 'granted');

    const request = page.waitForRequest('**/saveDevice');

    await bell.click();
    expect((await request).postDataJSON().data).toMatchObject({ private: true, public: true, ideas: true, reports: false });
    await expect(bell).toHaveAttribute('aria-pressed', 'true');

    await goTo(page, 'You');
    await expect(privately).toBeChecked();
    await expect(ideas).toBeChecked();
});

test('the bell of a private chat notices that notifications were blocked meanwhile', async ({ page: fuu, browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only there can a test pretend to have notifications');

    await pretendToHaveNotifications(fuu);

    const [togo] = await Promise.all([logInAs(browser, 'Togo'), logIn(fuu, 'Fuu')]);
    const hello = unique('hello all');

    await send(togo, hello);
    await fuu.getByRole('button', { name: 'Open history' }).click();
    await fuu.getByRole('article').filter({ hasText: hello }).getByRole('button', { name: 'Write privately' }).click();
    await expect(fuu.getByRole('heading', { name: 'Togo' })).toBeVisible();
    await send(fuu, unique('just for you'));

    const bell = fuu.getByRole('button', { name: /^Notifications from Togo/ });

    await bell.click();
    await expect(bell).toHaveAttribute('aria-pressed', 'true');
    await bell.click();
    await expect(bell).toHaveAttribute('aria-pressed', 'false');

    await setPermission(fuu, 'denied');
    await bell.click();
    await expect(fuu.getByRole('dialog', { name: 'Notifications' })).toContainText('does not allow notifications');
    await fuu.getByRole('button', { name: 'Got it' }).click();
    await expect(bell).toHaveAttribute('aria-pressed', 'false');

    await setPermission(fuu, 'granted');
    await bell.click();
    await expect(bell).toHaveAttribute('aria-pressed', 'true');
    await expect(fuu.getByRole('dialog')).toHaveCount(0);
});

test('a muted chat shows that right away, without waiting for the server', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only there can a test pretend to have notifications');

    await pretendToHaveNotifications(page);
    await logIn(page, 'Fuu');

    const bell = page.getByRole('button', { name: 'Notifications from Public chat' });

    await page.route('**/saveDevice', async route => {
        await new Promise(resolve => { setTimeout(resolve, 2_000); });
        await route.abort();
    });
    await expect(bell).toHaveAttribute('aria-pressed', 'false');
    await bell.click();
    await expect(bell).toHaveAttribute('aria-pressed', 'true', { timeout: 1_000 });

    // It could not be saved, so the bell tells the truth again.
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toContainText('That did not work');
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(bell).toHaveAttribute('aria-pressed', 'false');

    // Two changes in a row, and the last one counts.
    await page.unroute('**/saveDevice');
    await bell.click();
    await expect(bell).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(1_500);
    await expect(bell).toHaveAttribute('aria-pressed', 'true');
    await bell.click();
    await bell.click();
    await page.waitForTimeout(1_500);
    await expect(bell).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a report counts right away and can be taken back', async ({ page, browser }) => {
    const text = unique('not that bad');

    await Promise.all([logIn(page, 'Karin'), logInAs(browser, 'Troll').then(troll => send(troll, text))]);
    await page.getByRole('button', { name: 'Open history' }).click();

    const card = page.getByRole('article').filter({ hasText: text });
    const thanks = card.getByText('Thank you!');

    // The second half of a double-click doesn't take it back.
    await card.getByRole('button', { name: 'Report' }).dblclick();
    await expect(thanks).toBeVisible();

    // Still known after the list was closed.
    await page.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Open history' }).click();
    await card.getByRole('button', { name: 'Undo' }).click();
    await expect(thanks).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Report' })).toBeFocused();

    // What the server refuses is not shown as reported.
    await page.route('**/reportMessage', route => route.abort());
    await card.getByRole('button', { name: 'Report' }).click();
    await expect(card.getByRole('alert')).toBeVisible();
    await expect(thanks).toHaveCount(0);
});

test('an edited message changes for everybody, in the chat and in the history', async ({ page, browser }) => {
    const reader = await logInAs(browser, 'Karin');

    await logIn(page, 'Fuu');

    const [text, better] = [unique('with a tpyo'), unique('without a typo')];

    await send(page, text);
    await expect(arc(reader, text)).toBeAttached();
    await page.getByRole('button', { name: 'Open history' }).click();

    const own = page.getByRole('article').filter({ has: page.getByRole('button', { name: 'Edit' }) }).first();

    await own.getByRole('button', { name: 'Edit' }).click();

    const field = page.getByRole('textbox', { name: 'Edit message' });

    await expect(field).toBeFocused();
    await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();

    // Escape only leaves the field.
    await field.fill('never mind');
    await field.press('Escape');
    await expect(field).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'History' })).toBeVisible();
    await expect(own).toContainText(text);
    await expect(own.getByRole('button', { name: 'Edit' })).toBeFocused();

    // A tap beside the dialog closes it, but the edit goes on where it was.
    await own.getByRole('button', { name: 'Edit' }).click();
    await field.fill('half of a tho');
    await page.waitForTimeout(700);
    await page.mouse.click(4, 300);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Open history' }).click();
    await expect(field).toHaveValue('half of a tho');
    await expect(field).not.toBeFocused();

    await field.fill('www.example.com');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alert')).toContainText('Links are not allowed');
    await field.fill(better);
    await page.waitForTimeout(2_100);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(field).toHaveCount(0);
    await expect(own).toContainText(better);
    await expect(own).toContainText('edited');

    for (const reading of [page, reader]) {
        await expect(arc(reading, better)).toBeAttached();
        await expect(arc(reading, text)).toHaveCount(0);
    }
});

test('several tabs of a guest count as one person', async ({ browser, browserName }) => {
    const context = await browser.newContext();

    const readUids = async () => {
        const response = await fetch('http://127.0.0.1:9000/presence.json?ns=demo-aniapps-default-rtdb', { headers: { Authorization: 'Bearer owner' } });

        return Object.entries((await response.json()) as Record<string, object> ?? {});
    };

    const before = new Set((await readUids()).map(([uid]) => uid));
    const tabs = await Promise.all(Array.from({ length: 4 }, () => context.newPage()));

    const start = async (tab: Page) => {
        await tab.goto('/');
        await expect(tab.getByText(/ online$/)).toBeVisible();
    };

    // All at once is the hard case. In WebKit the many files of the dev server get stuck that way.
    if (browserName === 'webkit') for (const tab of tabs) await start(tab);
    else await Promise.all(tabs.map(start));

    // Other tests come and go at the same time, so only an account with all four tabs is surely this one.
    const own = async () => (await readUids()).find(([uid, connections]) => !before.has(uid) && Object.keys(connections).length === 4)?.[0];

    await expect.poll(own, { timeout: 10_000 }).toBeTruthy();

    const guest = await own();

    // Nothing of the guest is left once one of the tabs has logged in.
    await logIn(tabs[0] as Page, 'Fuu', { reload: false });
    await expect.poll(async () => (await readUids()).some(([uid]) => uid === guest)).toBe(false);
    await context.close();
});

test('a draft survives a reload, but not the logout', async ({ page }) => {
    await logIn(page, 'Fuu');

    const input = page.getByRole('textbox', { name: 'Message' });

    await input.fill('half a thought');
    await page.reload();
    await expect(input).toHaveValue('half a thought');
    await goTo(page, 'You');
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('button', { name: 'Continue as test user' })).toBeVisible();
    expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('draft')))).toEqual([]);
});

test('a tap on a fairy makes it deliver the next message', async ({ page }) => {
    await logIn(page, 'Fuu');

    for (const fairy of ['Inugami', 'Yoshiteru']) {
        // They float, so they never stand still long enough for the usual checks.
        await page.locator(`[data-tappable='true'] img[src*='${fairy}']`).click({ force: true });
        await expect(page.getByRole('button', { name: 'Choose a fairy' }).locator('img')).toHaveAttribute('src', new RegExp(fairy));
        await expect(page.getByRole('textbox', { name: 'Message' })).toBeFocused();
    }
});

test('new public messages are counted until the chat is opened', async ({ page, browser }) => {
    const [author] = await Promise.all([logInAs(browser, 'Togo'), logIn(page, 'Fuu')]);

    await goTo(page, 'Chats');
    await send(author, unique('anybody there'));

    const chat = page.getByRole('button', { name: /^Public chat/ });

    await expect(chat).toContainText(/\d+\+? unread/);
    await chat.click();
    await expect(page.getByRole('heading', { name: 'Public chat' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('public-read'))).toBeTruthy();
});

test('whoever comes into a chat finds all messages in place', async ({ page, browser }) => {
    const [author, text] = [await logInAs(browser, 'Togo'), unique('while you were away')];

    await page.goto('/');
    await expect(page.locator('svg textPath').first()).toBeVisible();
    await goTo(page, 'Chats');
    await send(author, text);

    const angles = await noteAngles(page);

    await page.getByRole('button', { name: /^Public chat/ }).click();
    await expect(arc(page, text)).toBeAttached();
    await page.waitForTimeout(700);
    expect(await angles.last(text)).toBeUndefined();
});

test('a new name also stands on older messages', async ({ page, browser }) => {
    const [reader, name, text] = [await (await browser.newContext()).newPage(), unique('Mimori'), unique('who was that')];

    await reader.goto('/');
    await logIn(page, 'Togo');
    await send(page, text);
    await expect(arc(reader, text)).toContainText('Togo');
    await goTo(page, 'You');
    await page.getByLabel('Display name').fill(name);
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(arc(reader, text)).toContainText(name);
});

test('a question can be answered right after it appears', async ({ page }) => {
    await logIn(page, 'Fuu');
    await goTo(page, 'You');
    await page.getByRole('button', { name: 'Delete account' }).click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Keep my account' }).click({ force: true });
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 1_000 });
});

test('only the content of the history scrolls, below its title', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open history' }).click();

    const dialog = page.getByRole('dialog');

    await expect(dialog.getByRole('article').first()).toBeVisible();
    expect(await dialog.evaluate(element => element.scrollHeight <= element.clientHeight)).toBe(true);
    expect(await dialog.evaluate(element => (element.lastElementChild?.scrollHeight ?? 0) > (element.lastElementChild?.clientHeight ?? 0))).toBe(true);
});

test('on a phone held sideways the fairies stand beside the messages', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await expect(page.locator('svg textPath').first()).toBeVisible();

    const boxes = await page.locator('[data-sender]').evaluateAll(fairies => fairies.map(fairy => fairy.getBoundingClientRect().toJSON() as DOMRect));
    const { bottom } = await page.locator('[data-glide="window"]').evaluate(scene => scene.getBoundingClientRect().toJSON() as DOMRect);

    expect(boxes).toHaveLength(5);

    for (const [index, box] of boxes.entries()) {
        expect(box.left).toBeGreaterThan(150);
        expect(box.bottom).toBeLessThan(bottom);

        for (const other of boxes.slice(index + 1)) {
            expect(Math.hypot(box.x - other.x, box.y - other.y)).toBeGreaterThan(box.width);
        }
    }
});

test('a copied link says so only for a moment', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only there can a test allow copying');

    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await logIn(page, 'Fuu');
    await goTo(page, 'Invite');

    const button = page.getByRole('button', { name: 'Copy code' });

    await button.click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    await expect(button).toBeVisible({ timeout: 4_000 });
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^[2-9A-HJ-NP-Z]{8}$/);
});

test('after the first tap, going back leads from the start to the list of chats', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('heading', { name: 'Public chat' }).click();
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Chats' })).toBeVisible();
});

test('admins have a badge, and nobody else can pass for one', async ({ page, browser }) => {
    const [other, text, otherText] = [await logInAs(browser, 'Togo'), unique('I run this'), unique('me too')];

    await logIn(page, 'Boss');
    await Promise.all([send(page, text), send(other, otherText)]);
    await expect(arc(other, text)).toBeAttached();
    await expect(arc(other, text)).not.toContainText('Admin');

    await fetch(`http://127.0.0.1:9000/admins/${await uidOf(text)}.json?ns=demo-aniapps-default-rtdb`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: 'true' });
    await expect(arc(other, text)).toContainText('Admin');
    await expect(arc(other, otherText)).not.toContainText('Admin');

    await other.getByRole('button', { name: 'Open history' }).click();
    await expect(other.getByRole('article').filter({ hasText: text }).getByText('Admin', { exact: true })).toBeVisible();
    await other.getByRole('button', { name: 'Close' }).click();

    await goTo(other, 'You');
    await other.getByLabel('Display name').fill('Togo • Admin');
    await other.getByRole('button', { name: 'Save name' }).click();
    await expect(other.getByRole('alert')).toContainText('This name is reserved.');
});

test('a switch can be turned on and off with a tap', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Only phones have a touch screen here');

    await pretendToHaveNotifications(page);
    await logIn(page, 'Fuu');
    await goTo(page, 'You');

    const toggle = page.getByRole('switch', { name: 'Public chat' });

    await expect(toggle).toBeEnabled();
    await expect(toggle).not.toBeChecked();
    await toggle.tap();
    await expect(toggle).toBeChecked();
    await toggle.tap();
    await expect(toggle).not.toBeChecked();
});

test('ideas have a room of their own, where messages stand straight', async ({ page, browser }) => {
    const [author] = await Promise.all([logInAs(browser, 'Karin'), logIn(page, 'Fuu')]);
    const text = unique('please add more udon');

    await goTo(page, 'Chats');
    await goTo(author, 'Chats');
    await author.getByRole('button', { name: /^Ideas & news/ }).click();
    await send(author, text);

    const room = page.getByRole('button', { name: /^Ideas & news/ });

    await expect(room).toContainText(/\d+\+? unread/);
    await room.click();
    await expect(page.getByRole('heading', { name: 'Ideas & news' })).toBeVisible();
    // The room slides in first.
    await expect(() => expectNothingCutOff(page)).toPass();

    const message = page.getByRole('listitem').filter({ hasText: text });

    await expect(message).toBeInViewport({ ratio: 1 });
    await expect(page.locator('svg textPath')).toHaveCount(0);

    await message.getByRole('button').click();
    await expect(page.getByRole('dialog', { name: 'Message' }).getByRole('button', { name: 'Write privately' })).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    // Once it has been read, nothing is left to count, and the public chat knows nothing of it.
    await goTo(page, 'Chats');
    await expect(room).not.toContainText('unread');
    await page.getByRole('button', { name: /^Public chat/ }).click();
    await expect(page.locator('svg textPath').first()).toBeAttached();
    await expect(arc(page, text)).toHaveCount(0);
});

test('a link leads to the ideas, and scrolling up there loads older ones without moving the others', async ({ page }) => {
    await page.goto('/#chat=ideas');
    await expect(page.getByRole('heading', { name: 'Ideas & news' })).toBeVisible();

    const entries = page.getByRole('listitem');

    await expect(entries).toHaveCount(40);
    await expect(entries.last()).toBeInViewport();

    // By its place from the end, because the older ones arrive in front of it.
    const oldest = entries.nth(-40);

    // At once. Playwright's own way waits until nothing moves, and the older ones may arrive meanwhile.
    await oldest.evaluate(element => element.scrollIntoView());
    await expect.poll(() => entries.count()).toBeGreaterThan(40);
    await expect(oldest).toBeInViewport();
    await expect(entries.first()).not.toBeInViewport();
});

test('a keyboard that covers the page lifts the field for messages, but not the bar with the main screens', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Only phones have such a keyboard');

    const KEYBOARD = 300;

    // What iPhones do: the page keeps its size, and only the part that is in sight gets smaller.
    await page.addInitScript(keyboard => {
        const viewport = window.visualViewport;
        if (!viewport) return;

        const hasKeyboard = () => document.activeElement?.matches('textarea, input:not([type="checkbox"])') ?? false;

        Object.defineProperty(viewport, 'height', { get: () => document.documentElement.clientHeight - (hasKeyboard() ? keyboard : 0) });
        document.addEventListener('focusin', () => setTimeout(() => viewport.dispatchEvent(new Event('resize')), 50));
    }, KEYBOARD);

    await logIn(page, 'Fuu');

    const bottom = page.viewportSize()?.height ?? 0;

    const endOf = async (element: Locator) => {
        const box = await element.boundingBox();

        return box && Math.round(box.y + box.height);
    };

    const composer = page.locator('form', { has: page.getByRole('textbox', { name: 'Message' }) });

    await page.getByRole('textbox', { name: 'Message' }).focus();
    await expect.poll(() => endOf(composer)).toBe(bottom - KEYBOARD);

    await goTo(page, 'You');

    const bar = page.getByRole('navigation', { name: 'Main screens' });
    const before = await bar.boundingBox();

    await page.getByLabel('Display name').focus();
    await expect.poll(() => endOf(page.getByRole('region', { name: 'You' }))).toBe(bottom - KEYBOARD);
    expect(await bar.boundingBox()).toEqual(before);
});

test('whoever comes back to an account with a name is not asked for one again', async ({ page, browser }) => {
    const id = `back-${Math.random()}`;
    const again = await (await browser.newContext()).newPage();

    // The test login makes an account for every new id.
    for (const visit of [page, again]) await visit.addInitScript(known => { crypto.randomUUID = () => known as ReturnType<typeof crypto.randomUUID>; }, id);

    await logIn(page, 'Fuu');
    await again.goto('/');
    await again.getByRole('button', { name: 'Log in to write' }).click();
    await again.getByRole('button', { name: 'Continue as test user' }).click();
    await expect(again.getByRole('textbox', { name: 'Message' })).toBeVisible();
    await expect(again.getByRole('dialog')).toHaveCount(0);
});
