import { describe, expect, test } from 'vitest';
import { Arc } from '@domain/arc';
import { ArcText } from '@domain/arcText';
import { Message } from '@domain/message';
import { Refusal } from '@domain/refusal';
import { Fairy } from '@domain/fairy';
import { Formation } from '@domain/formation';
import { Scene } from '@domain/scene';

/** Latin letters are 8 wide, everything else 15, roughly like the real font. */
const measure = (text: string) => [...text].reduce((width, c) => width + (c.charCodeAt(0) < 256 ? 8 : 15), 0);

const message = (id: string, text: string): Message => ({ id, text, uid: 'u', name: 'Fuu', fairy: 'inugami', ts: 0 });

const arcs = Array.from({ length: 12 }, (_, i) => Arc.create(message(`m${i}`, 'hello '.repeat(i + 1).trim()), { scale: 1, maxWidth: 280, maxRadius: 480 }, measure));

describe('wrapping', () => {
    test.each([
        'I pray that this will get better and actually get more accurate because I really love the anime',
        '次こそはぼた餅食べてくださいね。有無は言わせない。学校のことや部活のことでわからないことがあったらなんでも聞いてね。',
        'a'.repeat(160), 'mixed 日本語 and English テキスト, all in one line!!!',
    ])('keeps every character and the width of %s', text => {
        const lines = ArcText.wrap(text, 225, measure);

        expect(lines.join('').replaceAll(' ', '')).toBe(text.replaceAll(' ', ''));

        for (const line of lines) expect(measure(line)).toBeLessThanOrEqual(225);
    });

    test('keeps a kaomoji in one piece', () => {
        const lines = ArcText.wrap('the design is really cool! ヾ(≧▽≦*)o I BELIEVE IN YOU!', 225, measure);

        expect(lines.some(line => line.includes('ヾ(≧▽≦*)o'))).toBe(true);
    });

    test('leaves no short last line', () => {
        const text = '次こそはぼた餅食べてくださいね。有無は言わせない。';
        const lines = ArcText.wrapEvenly(text, 325, measure);

        expect(lines).toHaveLength(ArcText.wrap(text, 325, measure).length);
        expect(measure(lines.at(-1) ?? '')).toBeGreaterThan(100);
        expect(ArcText.wrapEvenly('Roger that.', 325, measure)).toEqual(['Roger that.']);
    });

    test('never starts a line with closing punctuation', () => {
        const lines = ArcText.wrap('これから仲良くしてくださいね。よろしくお願いします。', 14 * 15, measure);

        for (const line of lines) expect(line).not.toMatch(/^[。、]/);
    });
});

describe('stacking', () => {
    test('arcs touch each other and the newest stays clear of the fairies', () => {
        const placed = Arc.stack(arcs, 190, 480, 0);

        expect(placed.at(-1)?.outerRadius).toBe(480);
        placed.slice(1).forEach((arc, i) => expect(arc.outerRadius - arc.thickness).toBeCloseTo(placed[i]?.outerRadius ?? 0));
    });

    test('scrolled to the end, the oldest arc sits on the hub', () => {
        const oldest = Arc.stack(arcs, 190, 480, Arc.maxScroll(arcs, 190, 480))[0];

        expect((oldest?.outerRadius ?? 0) - (oldest?.thickness ?? 0)).toBeCloseTo(190);
    });

    test('a new message moves older ones inwards only when space has run out', () => {
        expect(Arc.shifts('m1', arcs.slice(0, 2), 190, 480).get('m0')).toBe(0);
        expect(Arc.shifts('m11', arcs, 190, 480).get('m10')).toBeCloseTo(arcs[11]?.thickness ?? 0);
    });

    test('a message can also arrive between others', () => {
        const shifts = Arc.shifts('m1', arcs.slice(0, 3), 190, 480);

        expect(shifts.get('m0')).toBe(0);
        expect(shifts.get('m2')).toBeCloseTo(-(arcs[1]?.thickness ?? 0));
    });
});

test('sweeping turns a point from outside the screen into place', () => {
    const start = Arc.sweep({ x: 0, y: 100 }, 1);

    expect(start.x).toBeCloseTo(100);
    expect(start.y).toBeCloseTo(0);
    expect(Arc.sweep({ x: 3, y: 100 }, 0)).toEqual({ x: 3, y: 100 });
});

test.each([[360, 580], [375, 740], [430, 860], [375, 350], [560, 850], [320, 250]])('scene %d x %d keeps fairies in sight and arcs above them', (width, height) => {
    const layout = Scene.layout(width, height);

    expect(layout.maxRadius).toBeGreaterThan(layout.hubRadius);

    const centers = Fairy.ALL.map((_, place) => Scene.placeCenter(place, layout));
    const radius = Scene.FAIRY_RADIUS * layout.fairyScale;

    centers.forEach(({ x, y }, place) => {
        expect(x - radius).toBeGreaterThan(0);
        expect(x + radius).toBeLessThan(Scene.WIDTH);
        expect(Math.hypot(x, y) - radius).toBeGreaterThan(layout.maxRadius);

        // In front there is space for the name too. In the back, more than half of the fairy is in sight.
        expect(Formation.isInFront(place) ? y + radius * 1.4 : y).toBeLessThan(layout.height);
    });

    centers.slice(1).forEach((center, i) => {
        const previous = centers[i] ?? center;

        expect(Math.hypot(center.x - previous.x, center.y - previous.y)).toBeGreaterThan((1 + Scene.SPEAKER_SCALE) * radius);
    });

    for (const { x, y } of Scene.contrailStars(layout)) {
        expect(Math.hypot(x, y)).toBeGreaterThan(layout.maxRadius);
        expect(x).toBeLessThan(Scene.WIDTH);
    }
});

test.each([[320, 470], [360, 640], [390, 744], [390, 400], [421, 810], [578, 1150]])('text in a scene of %d x %d pixels is readable and not cut off', (width, height) => {
    const layout = Scene.layout(width, height);
    const pixels = (Arc.TEXT_SIZE * layout.text.scale * width) / Scene.WIDTH;

    expect(pixels).toBeGreaterThanOrEqual(15);
    expect(pixels).toBeLessThan(18);

    const wide = (text: string) => [...text].length * Arc.TEXT_SIZE;
    const short = Arc.create(message('short', 'あ'.repeat(60)), layout.text, wide);
    const longest = Arc.create(message('longest', 'あ'.repeat(Message.MAX_LENGTH)), layout.text, wide);

    expect(short.scale).toBe(layout.text.scale);

    for (const arc of [short, longest]) {
        const placed = { ...arc, outerRadius: layout.maxRadius };

        arc.lines.forEach((line, index) => expect(wide(line) * arc.scale).toBeLessThanOrEqual(Arc.lineSpace(placed, index)));
    }
});

describe('formation', () => {
    test('a speaker from the back swaps places with a neighbor in front', () => {
        expect(Formation.bringToFront(Formation.START, 'aobozu', null)).toEqual(['inugami', 'kodama', 'aobozu', 'gyuki', 'yoshiteru']);
        expect(Formation.bringToFront(Formation.START, 'kodama', null)).toBe(Formation.START);
    });

    test('two who talk to each other both stay in front', () => {
        const first = Formation.bringToFront(Formation.START, 'aobozu', null);
        const second = Formation.bringToFront(first, 'kodama', 'aobozu');

        expect(Formation.isInFront(second.indexOf('aobozu'))).toBe(true);
        expect(Formation.isInFront(second.indexOf('kodama'))).toBe(true);
    });

    test('swapping fairies start and end in their places and do not run into each other', () => {
        const layout = Scene.layout(390, 720);
        const after = Formation.bringToFront(Formation.START, 'aobozu', null);
        const at = (fairy: Fairy, progress: number) => Scene.fairyCenter(fairy, Formation.START, after, progress, layout);

        expect(at('aobozu', 0)).toEqual(Scene.placeCenter(1, layout));
        expect(at('aobozu', 1)).toEqual(Scene.placeCenter(2, layout));
        expect(at('kodama', 1).y).toBeCloseTo(Scene.placeCenter(1, layout).y);
        expect(at('gyuki', 0.5)).toEqual(Scene.placeCenter(3, layout));
        expect(Math.hypot(at('aobozu', 0.5).x - at('kodama', 0.5).x, at('aobozu', 0.5).y - at('kodama', 0.5).y)).toBeGreaterThan(30);
    });
});

test('explains refusals and hides technical errors', () => {
    expect(Refusal.explain(Object.assign(new Error('x [400]'), { details: { reason: 'banned' } }))).toBe(Refusal.SENTENCES.banned);
    expect(Refusal.explain(new Error('ECONNRESET'))).toMatch(/did not work/);
});
