import { describe, expect, test } from 'vitest';
import { Arc, type MovingArc } from '@domain/arc';
import { ArcText } from '@domain/arcText';
import { Message } from '@domain/message';
import { Refusal } from '@domain/refusal';
import { Fairy } from '@domain/fairy';
import { Formation } from '@domain/formation';
import { Playback } from '@domain/playback';
import { Scene } from '@domain/scene';

/** Latin letters are 8 wide, everything else 15, roughly like the real font. */
const measure = (text: string) => [...text].reduce((width, c) => width + (c.charCodeAt(0) < 256 ? 8 : 15), 0);

const message = (id: string, text: string): Message => ({ id, text, uid: 'u', name: 'Fuu', fairy: 'inugami', ts: 0 });

const arcs = Array.from({ length: 12 }, (_, i) => Arc.create(message(`m${i}`, 'hello '.repeat(i + 1).trim()), { scale: 1, maxWidth: 280, maxRadius: 480, hubRadius: 170 }, measure));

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

    test('keeps the line breaks of the author', () => {
        expect(ArcText.wrapEvenly('one\ntwo three', 280, measure)).toEqual(['one', 'two three']);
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

    test('emoticons stay in one piece, sentences may break', () => {
        for (const run of ['ヾ(≧▽≦*)o', '(•̀ᴗ•́)و', '👍👍']) expect(ArcText.staysWhole(run), run).toBe(true);
        for (const run of ['cool!', 'naïve', '"2027"', ' ', 'これから仲良くしてくださいね。']) expect(ArcText.staysWhole(run), run).toBe(false);

        expect(ArcText.runsOf('a  b\nc').join('')).toBe('a  b\nc');
    });

    test('never starts a line with closing punctuation', () => {
        const lines = ArcText.wrap('これから仲良くしてくださいね。よろしくお願いします。', 14 * 15, measure);

        for (const line of lines) expect(line).not.toMatch(/^[。、]/);
    });
});

describe('long messages', () => {
    const text = { scale: 1, maxWidth: 280, maxRadius: 480, hubRadius: 170 };
    const create = (content: string) => Arc.create(message('m', content), text, measure);

    test.each(['word, '.repeat(83), 'これから仲良く、'.repeat(60), 'a'.repeat(Message.MAX_LENGTH)])('end with an ellipsis: %s', content => {
        const { lines, isCut } = create(content);

        expect(isCut).toBe(true);
        expect(lines).toHaveLength(6);
        expect(lines.at(-1)).toMatch(/[^\s,、]…$/u);

        const shown = lines.join('').slice(0, -1).replaceAll(' ', '');

        expect(content.replaceAll(' ', '').startsWith(shown)).toBe(true);
    });

    test('everything that fits stays as it is', () => {
        const content = "I pray that this'll get better and actually get more accurate because I really love the anime and the design is really cool! ヾ(≧▽≦*)o I BELIEVE IN YOU!";
        const { lines, isCut } = create(content);

        expect(isCut).toBe(false);
        expect(lines.join('').replaceAll(' ', '')).toBe(content.replaceAll(' ', ''));
    });
});

describe('stacking', () => {
    test('arcs touch each other and the newest stays clear of the fairies', () => {
        const placed = Arc.stack(arcs, 190, 480);

        expect(placed.at(-1)?.outerRadius).toBe(480);
        placed.slice(1).forEach((arc, i) => expect(arc.outerRadius - arc.thickness).toBeCloseTo(placed[i]?.outerRadius ?? 0));
    });

    test('a few arcs start at the hub', () => {
        const [oldest] = Arc.stack(arcs.slice(0, 2), 190, 480);

        expect((oldest?.outerRadius ?? 0) - (oldest?.thickness ?? 0)).toBeCloseTo(190);
    });
});

describe('moving from one state of the chat to the next', () => {
    const movingArc = (id: string, moving: MovingArc[]) => moving.find(({ arc }) => arc.message.id === id);

    test('a new arc sweeps in and moves older ones only when space has run out', () => {
        const withSpace = Arc.transition(arcs.slice(0, 1), arcs.slice(0, 2), 190, 480, false);

        expect(movingArc('m1', withSpace)?.start).toEqual({ turn: 1, scale: 1, opacity: 1 });
        expect(movingArc('m0', withSpace)).toMatchObject({ start: { turn: 0, scale: 1 }, end: { turn: 0, scale: 1 } });
        expect(movingArc('m10', Arc.transition(arcs.slice(0, 11), arcs, 190, 480, false))?.start.scale).toBeGreaterThan(1);
    });

    test('a deleted arc sweeps out and the others start where they were', () => {
        const few = arcs.slice(0, 3);
        const moving = Arc.transition(few, few.toSpliced(1, 1), 190, 480, false);
        const deleted = movingArc('m1', moving);
        const newer = movingArc('m2', moving);

        expect(deleted).toMatchObject({ isLeaving: true, start: { turn: 0 }, end: { turn: 1 } });
        expect(newer?.start.scale).toBeGreaterThan(1);
        expect(newer && Arc.poseAt(newer, 1)).toEqual({ turn: 0, scale: 1, opacity: 1 });
    });

    test('while scrolling nothing sweeps, arcs slide on and fade', () => {
        const back = Arc.transition(arcs, arcs.slice(0, 11), 190, 480, true);
        const forward = Arc.transition(arcs.slice(0, 11), arcs, 190, 480, true);

        for (const { start, end } of [...back, ...forward]) expect([start.turn, end.turn]).toEqual([0, 0]);

        const gone = movingArc('m11', back);

        expect(gone).toMatchObject({ isLeaving: true, start: { opacity: 1 }, end: { opacity: 0 } });
        expect(gone?.end.scale).toBeGreaterThan(1);
        expect(movingArc('m11', forward)?.start).toEqual(gone?.end);
    });

    test('while scrolling arcs keep their size and stay together', () => {
        const back = Arc.transition(arcs, arcs.slice(0, 11), 190, 480, true);

        for (const progress of [0, 0.3, 0.7, 1]) {
            const drawn = back.map(moving => Arc.drawAt(moving, progress, true)).toSorted((a, b) => a.arc.outerRadius - b.arc.outerRadius);

            for (const [index, { arc, pose }] of drawn.entries()) {
                const inner = drawn[index - 1]?.arc;

                expect(pose.scale).toBe(1);

                if (inner) expect(arc.outerRadius - arc.thickness).toBeCloseTo(inner.outerRadius);
            }
        }
    });

    test('an arc that slides under the hub stays visible until the end', () => {
        const before = Arc.stack(arcs.slice(0, 11), 190, 480).find(arc => arc.outerRadius > 190);
        const moving = Arc.transition(arcs.slice(0, 11), arcs, 190, 480, false);

        expect(movingArc(before?.message.id ?? '', moving)).toBeDefined();
    });
});

describe('playing changes of the chat', () => {
    const chat = Array.from({ length: 30 }, (_, i) => message(`m${String(i).padStart(2, '0')}`, 'hello'));
    const seen = new Set(chat.slice(0, 20).map(({ id }) => id));
    const ids = (messages?: Message[]) => messages?.map(({ id }) => id);

    test('messages arrive one after another', () => {
        const step = Playback.next(chat.slice(0, 20), chat.slice(0, 22), null, seen);

        expect(ids(step?.from)).toEqual(ids(chat.slice(0, 20)));
        expect(ids(step?.to)).toEqual(ids(chat.slice(0, 21)));
        expect(Playback.next(chat.slice(0, 22), chat.slice(0, 22), null, seen)).toBeNull();
    });

    test('a message can arrive between others, while another one is deleted', () => {
        const step = Playback.next(chat.slice(0, 20).toSpliced(5, 1), chat.slice(1, 20), null, new Set());

        expect(ids(step?.to)).toEqual(ids(chat.slice(1, 20)));
    });

    test('older messages are there without an animation', () => {
        const step = Playback.next(chat.slice(10, 20), chat.slice(0, 20), null, seen);

        expect(ids(step?.from)).toEqual(ids(step?.to));
    });

    test('scrolling moves all messages at once, and new ones wait', () => {
        expect(ids(Playback.next(chat.slice(0, 20), chat, 'm16', seen)?.to)).toEqual(ids(chat.slice(0, 17)));
        expect(ids(Playback.next(chat.slice(0, 17), chat, null, seen)?.to)).toEqual(ids(chat.slice(0, 20)));
        expect(Playback.next(chat.slice(0, 17), chat, 'm16', seen)).toBeNull();
    });

    test('back at the end, known messages slide in and only new ones arrive', () => {
        const slide = Playback.next(chat.slice(0, 17), chat.slice(0, 21), null, seen);

        expect(slide?.isScrolling).toBe(true);

        const arrival = Playback.next(slide?.to ?? [], chat.slice(0, 21), null, seen);

        expect(arrival?.isScrolling).toBe(false);
        expect(ids(arrival?.to)).toEqual(ids(chat.slice(0, 21)));
    });

    test('only a new message counts as an arrival', () => {
        const arrivalIn = (shown: Message[], messages: Message[]) => {
            const step = Playback.next(shown, messages, null, seen);

            return step && Playback.arrivalOf(step)?.id;
        };

        expect(arrivalIn(chat.slice(0, 20), chat.slice(0, 22))).toBe('m20');
        expect(arrivalIn([], chat.slice(20, 21))).toBe('m20');

        // Back to known messages, older ones, a deleted one, and whoever has just come in.
        expect(arrivalIn(chat.slice(0, 17), chat.slice(0, 20))).toBeUndefined();
        expect(arrivalIn(chat.slice(10, 20), chat.slice(0, 20))).toBeUndefined();
        expect(arrivalIn(chat.slice(0, 20), chat.slice(0, 19))).toBeUndefined();
        expect(Playback.arrivalOf(Playback.enter(chat))).toBeNull();
    });
});

test('moving turns a point from outside the screen into place', () => {
    const start = Arc.move({ x: 0, y: 100 }, { turn: 1, scale: 1, opacity: 1 });

    expect(start.x).toBeCloseTo(100);
    expect(start.y).toBeCloseTo(0);
    expect(Arc.move({ x: 3, y: 100 }, { turn: 0, scale: 2, opacity: 1 })).toEqual({ x: 6, y: 200 });
});

test.each([[360, 580], [375, 740], [430, 860], [375, 350], [560, 850], [320, 250]])('scene %d x %d keeps fairies in sight and arcs above them', (width, height) => {
    const layout = Scene.layout(width, height);

    expect(layout.maxRadius).toBeGreaterThan(layout.hubRadius);

    const centers = Fairy.ALL.map((_, place) => Scene.placeCenter(place, layout));
    const radius = Scene.FAIRY_RADIUS * layout.fairyScale;

    for (const { x, y } of centers) {
        expect(x - radius).toBeGreaterThan(0);
        expect(x + radius).toBeLessThan(Scene.WIDTH);
        expect(Math.hypot(x, y) - radius).toBeGreaterThan(layout.maxRadius);

        // The name stands below the fairy.
        expect(y + radius * 1.4).toBeLessThan(layout.height);
    }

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

test.each([[375, 590], [393, 670], [430, 790]])('in a short chat on a phone of %d x %d pixels, messages next to the hub are not cut off', (width, height) => {
    const { hubRadius, text } = Scene.layout(width, height);

    for (const length of [10, 20, 29, 33, 36, 45, 60, 80]) {
        const arc = Arc.create(message('m', 'word '.repeat(40).slice(0, length).trim()), text, measure);
        const placed = { ...arc, outerRadius: hubRadius + arc.thickness };

        arc.lines.forEach((line, index) => {
            const name = index === arc.lines.length - 1 ? `${Arc.NAME_GAP}Fuu` : '';

            expect(measure(line + name) * arc.scale).toBeLessThanOrEqual(Arc.lineSpace(placed, index));
        });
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

test('with the keyboard open the newest message ends right above it, at its full size', () => {
    const { maxRadius } = Scene.layout(393, 670);

    expect(maxRadius - Scene.lift(maxRadius, 280)).toBe(280 - Scene.KEYBOARD_GAP);
    expect(Scene.lift(100, 280)).toBe(0);
});

test('a scene that is too low for the stars has none, instead of trails that end above their start', () => {
    for (const height of [60, 110, 200, 290]) {
        const layout = Scene.layout(320, height);

        for (const { y } of Scene.contrailStars(layout)) expect(y).toBeLessThan(layout.height);
    }

    expect(Scene.contrailStars(Scene.layout(390, 700))).toHaveLength(2);
});

test('Japanese messages are marked as such, emoticons alone are not Japanese', () => {
    for (const text of ['これから…', 'カリン', '友奈 is here']) expect(Message.languageOf({ text }), text).toBe('ja');
    for (const text of ['well…', '(•̀ᴗ•́)و', 'ヾ(≧▽≦*)o'.slice(1)]) expect(Message.languageOf({ text }), text).toBeUndefined();
});

test('a plate lies behind its part of the line, and only if all of it is in sight', () => {
    const [arc] = Arc.stack([Arc.create(message('m', 'hello'), { scale: 1, maxWidth: 280, maxRadius: 480, hubRadius: 170 }, measure, 'Admin')], 170, 480);
    if (!arc) throw new Error('no arc');

    expect(arc.mark).toBe('Admin');
    expect(Arc.platePath(arc, 0, { from: 60, to: 80, size: 8 })).toMatch(/^M [\d.]+ [\d.]+ A /);
    expect(Arc.platePath(arc, 0, { from: 60, to: Arc.lineSpace(arc, 0) + 1, size: 8 })).toBeNull();
});
