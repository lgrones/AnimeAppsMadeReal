// Records the app while it replays the messages from the anime, as a GIF of its own and one side by side with the anime.
// Uses the real components with made-up messages, so it needs neither the emulators nor the dev server.
//
// Usage: node scripts/showcase/record.ts            Needs ffmpeg. The results are in scripts/showcase/out
//        node scripts/showcase/record.ts answers    only this shot, to try something out
//
// What happens when, and where the camera is, stands in shots.ts.
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { type Browser, chromium, type Page } from '@playwright/test';
import { ROOT, startServer } from './server.ts';
import { PICTURE, type Shot, SHOTS } from './shots.ts';
import type { Showcase } from './stage.tsx';

declare const showcase: Showcase;

const REFERENCE = join(ROOT, 'public/assets/about/Reference.mp4');
const OUT = join(import.meta.dirname, 'out');

/** As many pictures per second as the reference clip. GIFs show every second one. */
const FPS = 30;
const GIF_FPS = 15;
/** The recording has this many pixels for every one in shots.ts. */
const SHARPNESS = 2;
/** Every picture is made of several small steps, like on a screen with 60 of them per second. */
const STEP_MS = 1000 / 60;
const STEPS = 60 / FPS;
/** Before the recording starts, nobody sees the steps. The app doesn't take larger ones than this. */
const HIDDEN_STEP_MS = 50;
/** Enough for a message to arrive, or for everything to come to rest. */
const SETTLED_MS = 900;

/** How often a picture is taken again until it is complete. */
const MAX_ATTEMPTS = 10;

const GIF_WIDTH = 720;
const COMPARISON_WIDTH = 1200;
const LABEL_HEIGHT = 60;

/** How far the clock of each page has been turned, in ms. */
const clocks = new WeakMap<Page, number>();

const advance = async (page: Page, duration = STEP_MS) => {
    const before = clocks.get(page) ?? 0;
    const now = before + duration;

    clocks.set(page, now);
    await page.clock.runFor(Math.round(now) - Math.round(before));

    // React draws in a task of its own, which has to be over before the animations can be moved.
    await page.evaluate(time => new Promise<void>(resolve => {
        const { port1, port2 } = new MessageChannel();

        port1.onmessage = () => {
            showcase.syncAnimations(time);
            resolve();
        };

        port2.postMessage(null);
    }), now);
};

const settle = async (page: Page) => {
    for (let waited = 0; waited < SETTLED_MS; waited += HIDDEN_STEP_MS) await advance(page, HIDDEN_STEP_MS);
};

/** The moment in the recording that belongs to one in the reference clip. */
const momentOf = ({ footage }: Shot, second: number): number => {
    let passed = 0;

    for (const [start, end] of footage) {
        if (second >= start && second < end) return passed + second - start;

        passed += end - start;
    }

    throw new Error(`Nothing of the clip is shown at ${second} s.`);
};

const countFrames = ({ footage }: Shot): number => footage.reduce((sum, [start, end]) => sum + Math.round((end - start) * FPS), 0);

/** Opens the stage with a clock that only moves when it is told to. */
const openStage = async (browser: Browser, address: string): Promise<Page> => {
    const page = await browser.newPage({ viewport: PICTURE, deviceScaleFactor: SHARPNESS });

    page.setDefaultTimeout(15_000);
    page.on('pageerror', error => console.error(error));
    await page.clock.install({ time: 0 });
    await page.goto(address);
    await page.waitForFunction(() => 'showcase' in window);
    await page.evaluate(() => showcase.loadEverything());
    await page.clock.pauseAt(60_000);

    return page;
};

/**
 * Now and then Chrome takes a picture before it has drawn all fairies, and they would flicker. Nothing moves in the
 * meantime, so a picture is complete once the next one is the same.
 */
const photograph = async (page: Page): Promise<Buffer> => {
    // Packing each one as a PNG would take most of the time. At this quality nobody sees a difference.
    const take = () => page.screenshot({ type: 'jpeg', quality: 98 });

    let picture = await take();

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const next = await take();
        if (next.equals(picture)) return picture;

        picture = next;
    }

    throw new Error('The stage never stands still.');
};

const recordShot = async (page: Page, shot: Shot, folder: string, firstFrame: number) => {
    await page.evaluate(camera => showcase.open(camera), shot.camera);
    await settle(page);

    await page.evaluate(lines => showcase.add(...lines), [...shot.before]);
    await settle(page);

    for (const fairy of shot.warmUp) {
        await page.evaluate(speaker => showcase.add({ fairy: speaker, text: '…' }), fairy);
        await settle(page);
    }

    await page.evaluate(count => showcase.keepFirst(count), shot.before.length);
    await settle(page);

    const waiting = shot.arriving.map(line => ({ ...line, frame: Math.round(momentOf(shot, line.at) * FPS) }));

    for (let frame = 0; frame < countFrames(shot); frame++) {
        for (const { fairy, text } of waiting.filter(line => line.frame === frame)) {
            await page.evaluate(line => showcase.add(line), { fairy, text });
        }

        for (let step = 0; step < STEPS; step++) await advance(page);

        writeFileSync(join(folder, `${String(firstFrame + frame).padStart(5, '0')}.jpg`), await photograph(page));
    }
};

/** The strip above the comparison, with a name for each half. */
const drawLabels = async (page: Page, path: string) => {
    await page.evaluate(() => {
        document.body.style.cssText = 'display: grid; grid-template-columns: 1fr 1fr; place-items: center; min-height: 0; height: 100vh; background: #101c28; font-size: 30px; line-height: 1';
        document.body.innerHTML = '<span>the anime</span><span>my attempt</span>';
    });

    await page.setViewportSize({ width: PICTURE.width * 2, height: LABEL_HEIGHT });
    await page.screenshot({ path });
};

const run = promisify(execFile);

const ffmpeg = (...args: string[]) => run('ffmpeg', ['-v', 'error', '-y', ...args]);

const makeMp4 = (inputs: string[], filter: string, path: string) =>
    ffmpeg(...inputs, '-filter_complex', `${filter},format=yuv420p[out]`, '-map', '[out]', '-c:v', 'libx264', '-color_range', 'tv', '-crf', '17', '-preset', 'slow', '-movflags', '+faststart', path);

const makeGif = (video: string, width: number, path: string) =>
    ffmpeg('-i', video, '-filter_complex', `fps=${GIF_FPS},scale=${width}:-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, path);

/** The same parts of the anime that the recording follows. */
const cutFootage = (shots: readonly Shot[]): string => {
    const parts = shots.flatMap(shot => shot.footage);
    const cuts = parts.map(([start, end], index) =>
        `[0:v]fps=${FPS},trim=start_frame=${Math.round(start * FPS)}:end_frame=${Math.round(start * FPS) + Math.round((end - start) * FPS)},setpts=PTS-STARTPTS[c${index}]`);

    return `${cuts.join(';')};${parts.map((_, index) => `[c${index}]`).join('')}concat=n=${parts.length}[anime]`;
};

const [only] = process.argv.slice(2);
const shots = only ? SHOTS.filter(shot => shot.name === only) : SHOTS;
if (shots.length === 0) throw new Error(`There is no shot "${only}". Known: ${SHOTS.map(shot => shot.name).join(', ')}`);

const temporary = mkdtempSync(join(tmpdir(), 'showcase-'));

const server = await startServer(join(temporary, 'vite'));
const browser = await chromium.launch();

try {
    // The first page also makes the server prepare all files.
    const first = await openStage(browser, server.address);

    await Promise.all(shots.map(async (shot, index) => {
        const page = index === 0 ? first : await openStage(browser, server.address);
        const firstFrame = shots.slice(0, index).reduce((sum, earlier) => sum + countFrames(earlier), 0);

        await recordShot(page, shot, temporary, firstFrame);
        console.log(`Recorded "${shot.name}".`);
    }));

    const labels = join(temporary, 'labels.png');

    await drawLabels(first, labels);
    mkdirSync(OUT, { recursive: true });

    const recording = ['-framerate', String(FPS), '-i', join(temporary, '%05d.jpg')];
    const [app, comparison] = [join(OUT, 'app.mp4'), join(OUT, 'comparison.mp4')];
    // JPEGs use the whole range of brightness, which some players show too dark in videos.
    const videoColors = 'scale=in_range=pc:out_range=tv,format=yuv420p';
    const half = `scale=${PICTURE.width}:${PICTURE.height}:flags=lanczos,setsar=1`;

    const appReady = makeMp4(recording, `[0:v]${videoColors}`, app);
    const comparisonReady = makeMp4(
        ['-i', REFERENCE, ...recording, '-loop', '1', '-framerate', String(FPS), '-i', labels],
        `${cutFootage(shots)};[anime]${half}[left];[1:v]${videoColors},${half}[right];[left][right]hstack[both];[2:v]scale=${PICTURE.width * 2}:-1,setsar=1[names];[names][both]vstack=shortest=1`,
        comparison,
    );

    await Promise.all([
        appReady.then(() => makeGif(app, GIF_WIDTH, join(OUT, 'app.gif'))),
        comparisonReady.then(() => makeGif(comparison, COMPARISON_WIDTH, join(OUT, 'comparison.gif'))),
    ]);
    console.log(`Done, see ${OUT}`);
} finally {
    await browser.close();
    await server.close();
    rmSync(temporary, { recursive: true });
}
