import { describe, expect, test } from 'vitest';
import { Arc } from '@domain/arc';
import { ArcText } from '@domain/arcText';
import type { Message } from '@domain/message';
import { Refusal } from '@domain/refusal';
import { Fairy } from '@domain/fairy';
import { Scene } from '@domain/scene';

/** Latin letters are 8 wide, everything else 15, roughly like the real font. */
const measure = (text: string) => [...text].reduce((width, c) => width + (c.charCodeAt(0) < 256 ? 8 : 15), 0);

const message = (id: string, text: string): Message => ({ id, text, uid: 'u', name: 'Fuu', fairy: 'inugami', ts: 0 });

const arcs = Array.from({ length: 12 }, (_, i) => Arc.create(message(`m${i}`, 'hello '.repeat(i + 1).trim()), measure));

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

test.each([[360, 580], [375, 740], [430, 860], [375, 350], [560, 850], [320, 250]])('scene %d x %d keeps fairies inside and arcs above them', (width, height) => {
    const layout = Scene.layout(width, height);

    expect(layout.maxRadius).toBeGreaterThan(layout.hubRadius);

    for (const fairy of Fairy.ALL) {
        const { x, y } = Scene.fairyCenter(fairy, layout);
        const radius = Scene.FAIRY_RADIUS * layout.fairyScale;

        expect(x - radius).toBeGreaterThan(0);
        expect(x + radius).toBeLessThan(Scene.WIDTH);
        expect(y + radius * 1.6).toBeLessThan(layout.height);
        expect(Math.hypot(x, y) - radius).toBeGreaterThan(layout.maxRadius);
    }

    const centers = Fairy.ALL.map(fairy => Scene.fairyCenter(fairy, layout));

    centers.slice(1).forEach((center, i) => {
        const previous = centers[i] ?? center;

        expect(Math.hypot(center.x - previous.x, center.y - previous.y)).toBeGreaterThan(2 * Scene.FAIRY_RADIUS * layout.fairyScale);
    });
});

test('explains refusals and hides technical errors', () => {
    expect(Refusal.explain(Object.assign(new Error('x [400]'), { details: { reason: 'banned' } }))).toBe(Refusal.SENTENCES.banned);
    expect(Refusal.explain(new Error('ECONNRESET'))).toMatch(/did not work/);
});
